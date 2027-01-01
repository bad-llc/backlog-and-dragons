import { key } from "./jira.mjs";

const fields = `id identifier title description createdAt priority trashed
state { name type } parent { identifier } labels(first: 50) { nodes { name } }`;
const rootQuery = `query Root($id: String!) { issue(id: $id) { ${fields} } }`;
const childQuery = `query Children($parents: [ID!], $after: String) {
issues(first: 100, after: $after, includeArchived: true, filter: { parent: { id: { in: $parents } } }) {
nodes { ${fields} } pageInfo { hasNextPage endCursor } } }`;

// Linear has no issue types. A label wins, first match in this order.
const labelTypes = [
  ["Epic", ["epic"]],
  ["Bug", ["bug", "defect"]],
  ["Task", ["task", "chore"]],
  ["Story", ["story", "feature"]],
];
// Then the place in the tree: a root with children, or two or more levels down.
function typeOf({ labels }, depth, hasChildren) {
  const names = labels.nodes.map(({ name }) => name.trim().toLowerCase());
  const found = labelTypes.find(([, words]) =>
    words.some((word) => names.includes(word)),
  );
  if (found) return found[0];
  if (depth === 0) return hasChildren ? "Epic" : "Story";
  return depth === 1 ? "Story" : "Sub-task";
}
const priorities = [undefined, "Highest", "High", "Medium", "Low"];
// Jira's category keys. Canceled and duplicate are closed but never done.
const categories = {
  completed: "done",
  started: "indeterminate",
  triage: "new",
  backlog: "new",
  unstarted: "new",
};
function normalize(node, depth, hasChildren) {
  const priority = priorities[node.priority];
  return {
    key: node.identifier,
    fields: {
      summary: node.title,
      description: node.description ?? "",
      issuetype: { name: typeOf(node, depth, hasChildren) },
      created: node.createdAt,
      status: {
        name: node.state.name,
        statusCategory: { key: categories[node.state.type] ?? "undefined" },
      },
      ...(priority && { priority: { name: priority } }),
      ...(node.parent && { parent: { key: node.parent.identifier } }),
    },
  };
}
const byKey = (a, b) => {
  const [[x, m], [y, n]] = [a, b].map((v) => v.identifier.split("-"));
  return x === y ? m - n : x < y ? -1 : 1;
};

export async function linear(root, env = process.env, request = fetch) {
  key(root);
  const { LINEAR_API_KEY } = env;
  if (!LINEAR_API_KEY) throw Error("Set LINEAR_API_KEY");
  // fetch quotes a malformed header value in its error, so refuse it here.
  if (!/^[\x21-\x7e]+$/.test(LINEAR_API_KEY))
    throw Error("LINEAR_API_KEY has spaces or unusual characters");
  async function call(query, variables) {
    let response, result;
    try {
      response = await request("https://api.linear.app/graphql", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: LINEAR_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query, variables }),
      });
    } catch {
      throw Error("Could not reach Linear");
    }
    if (!response.ok) throw Error("Linear returned HTTP " + response.status);
    try {
      result = await response.json();
    } catch {
      throw Error("Linear returned an unreadable response");
    }
    // A 200 can carry errors with partial data, which would drop cards.
    if (result?.errors?.length || !result?.data)
      throw Error("Linear refused the query. Check the key and its access");
    return result.data;
  }
  const { issue } = await call(rootQuery, { id: root });
  if (!issue) throw Error("Linear did not return the issue");
  key(issue.identifier);
  const seen = new Set([issue.id]);
  const levels = [[issue]];
  while (levels.at(-1).length) {
    const parents = levels.at(-1).map(({ id }) => id);
    const level = [];
    while (parents.length) {
      const batch = parents.splice(0, 40);
      const cursors = new Set();
      let after = null;
      do {
        const { issues } = await call(childQuery, { parents: batch, after });
        for (const node of issues.nodes) {
          key(node.identifier);
          if (seen.has(node.id) || node.trashed) continue;
          seen.add(node.id);
          level.push(node);
        }
        const { hasNextPage, endCursor } = issues.pageInfo;
        if (hasNextPage && (!endCursor || cursors.has(endCursor)))
          throw Error("Invalid Linear pagination");
        cursors.add(endCursor);
        after = hasNextPage ? endCursor : null;
      } while (after);
    }
    levels.push(level.sort(byKey));
  }
  return {
    issues: levels.flatMap((level, depth) =>
      level.map((node) => normalize(node, depth, levels[1].length > 0)),
    ),
  };
}
