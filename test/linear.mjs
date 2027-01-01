import test from "node:test";
import assert from "node:assert/strict";
import { forge } from "../src/cards.mjs";
import { linear } from "../src/linear.mjs";

const env = { LINEAR_API_KEY: "fake-key-for-tests" };
function node(number, parent, extra = {}) {
  const { labels = [], ...rest } = extra;
  return {
    id: "uuid-" + number,
    identifier: "QUEST-" + number,
    title: "Chore number " + number,
    description: null,
    createdAt: "2025-01-01T09:00:00.000Z",
    priority: 0,
    trashed: null,
    state: { name: "Todo", type: "unstarted" },
    parent: parent ? { identifier: "QUEST-" + parent } : null,
    labels: { nodes: labels.map((name) => ({ name })) },
    ...rest,
  };
}
// Answers like the API: children of the asked parents, `size` at a time.
function server(nodes, { size = 100, calls = [] } = {}) {
  return async (url, options) => {
    const { query, variables } = JSON.parse(options.body);
    calls.push({ url, options, query, variables });
    if ("id" in variables)
      return Response.json({
        data: { issue: nodes.find((n) => n.identifier === variables.id) },
      });
    const ids = variables.parents.map((id) => id.replace("uuid-", "QUEST-"));
    const found = nodes.filter((n) => ids.includes(n.parent?.identifier));
    const start = Number(variables.after ?? 0);
    const end = start + size;
    return Response.json({
      data: {
        issues: {
          nodes: found.slice(start, end),
          pageInfo: {
            hasNextPage: end < found.length,
            endCursor: String(end),
          },
        },
      },
    });
  };
}
const byKey = ({ issues }) =>
  Object.fromEntries(issues.map((i) => [i.key, i.fields]));

test("reads every descendant across pages in a stable order", async () => {
  const calls = [];
  const nodes = [node(1), node(10, 1), node(3, 1), node(2, 1), node(4, 3)];
  const got = await linear("QUEST-1", env, server(nodes, { size: 2, calls }));
  assert.deepEqual(
    got.issues.map((i) => i.key),
    ["QUEST-1", "QUEST-2", "QUEST-3", "QUEST-10", "QUEST-4"],
  );
  assert.deepEqual(
    calls.map((c) => c.variables.after),
    [undefined, null, "2", null, null],
  );
  for (const { url, options, query, variables } of calls) {
    assert.equal(url, "https://api.linear.app/graphql");
    assert.equal(options.redirect, "error");
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.headers.Authorization, env.LINEAR_API_KEY);
    if (variables.parents) assert.match(query, /includeArchived: true/);
  }
  nodes.reverse();
  assert.deepEqual(await linear("QUEST-1", env, server(nodes)), got);
  assert.equal(forge(got).length, 5);
});
test("asks for more than 40 parents in batches", async () => {
  const calls = [];
  const nodes = [node(1)];
  for (let i = 2; i <= 52; i++) nodes.push(node(i, 1));
  const got = await linear("QUEST-1", env, server(nodes, { calls }));
  assert.equal(got.issues.length, 52);
  assert.deepEqual(
    calls.slice(1).map((c) => c.variables.parents.length),
    [1, 40, 11],
  );
});
test("labels win, then the place in the tree sets the type", async () => {
  const fields = byKey(
    await linear(
      "QUEST-1",
      env,
      server([
        node(1),
        node(2, 1),
        node(3, 2),
        node(4, 1, { labels: ["Customer", " BUG "] }),
        node(5, 3, { labels: ["chore"] }),
        node(6, 1, { labels: ["Feature", "Epic"] }),
      ]),
    ),
  );
  assert.deepEqual(
    Object.entries(fields).map(([key, f]) => [key, f.issuetype.name]),
    [
      ["QUEST-1", "Epic"],
      ["QUEST-2", "Story"],
      ["QUEST-4", "Bug"],
      ["QUEST-6", "Epic"],
      ["QUEST-3", "Sub-task"],
      ["QUEST-5", "Task"],
    ],
  );
  const lone = await linear("QUEST-7", env, server([node(7)]));
  assert.equal(lone.issues[0].fields.issuetype.name, "Story");
});
test("status, priority, dates and parents take the shared shape", async () => {
  const state = (type) => ({ state: { name: "Column", type } });
  const fields = byKey(
    await linear(
      "QUEST-1",
      env,
      server([
        node(1, null, { priority: 1, description: "Words" }),
        node(2, 1, { ...state("completed"), priority: 2 }),
        node(3, 1, state("started")),
        node(4, 1, state("canceled")),
        node(5, 1, state("duplicate")),
        node(6, 1, { trashed: true }),
      ]),
    ),
  );
  assert.deepEqual(fields["QUEST-1"], {
    summary: "Chore number 1",
    description: "Words",
    issuetype: { name: "Epic" },
    created: "2025-01-01T09:00:00.000Z",
    status: { name: "Todo", statusCategory: { key: "new" } },
    priority: { name: "Highest" },
  });
  assert.deepEqual(
    [2, 3, 4, 5].map((n) => fields["QUEST-" + n].status.statusCategory.key),
    ["done", "indeterminate", "undefined", "undefined"],
  );
  assert.deepEqual(fields["QUEST-2"].parent, { key: "QUEST-1" });
  assert.equal(fields["QUEST-2"].priority.name, "High");
  assert.ok(!("priority" in fields["QUEST-3"]));
  assert.ok(!("QUEST-6" in fields));
});
test("stops on cycles and broken pagination", async () => {
  const loop = [node(1, 2), node(2, 1)];
  const got = await linear("QUEST-1", env, server(loop));
  assert.equal(got.issues.length, 2);
  for (const endCursor of ["same", null]) {
    const issues = { nodes: [], pageInfo: { hasNextPage: true, endCursor } };
    await assert.rejects(
      linear("QUEST-1", env, async (_, { body }) =>
        Response.json({
          data: JSON.parse(body).variables.parents
            ? { issues }
            : { issue: node(1) },
        }),
      ),
      /Invalid Linear pagination/,
    );
  }
});
test("bad keys and settings fail before any request", async () => {
  const never = () => assert.fail("made a request");
  for (const bad of ["quest-1", "QUEST-1) {", "../QUEST-1", ""])
    await assert.rejects(linear(bad, env, never), /issue key/);
  await assert.rejects(linear("QUEST-1", {}, never), /Set LINEAR_API_KEY/);
});
test("no failure shows the API key or the server's words", async () => {
  const secret = env.LINEAR_API_KEY;
  const errors = [{ message: secret }];
  const failures = [
    async () => {
      throw Error("failed with " + secret);
    },
    async () => new Response(secret, { status: 401 }),
    async () => new Response(secret),
    async () => Response.json({ errors }),
    async () => Response.json({ data: { issue: node(1) }, errors }),
    async () => Response.json({ data: { issue: null } }),
  ];
  for (const request of failures)
    await assert.rejects(linear("QUEST-1", env, request), (err) => {
      assert.match(err.message, /Linear/);
      assert.ok(!(err.stack + String(err.cause)).includes(secret));
      return true;
    });
  await assert.rejects(
    linear("QUEST-1", { LINEAR_API_KEY: secret + "\nX" }, () =>
      assert.fail("made a request"),
    ),
    (err) => /unusual/.test(err.message) && !err.message.includes(secret),
  );
});
