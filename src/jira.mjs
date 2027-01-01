export function key(value) {
  if (
    typeof value !== "string" ||
    !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(value ?? "")
  )
    throw Error("Expected an issue key like LAB-1");
  return value;
}

export async function jira(root, env = process.env, request = fetch) {
  key(root);
  const { JIRA_URL, JIRA_EMAIL, JIRA_TOKEN } = env;
  if (!JIRA_URL || !JIRA_EMAIL || !JIRA_TOKEN)
    throw Error("Set JIRA_URL, JIRA_EMAIL and JIRA_TOKEN");
  const url = new URL(JIRA_URL);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error("Use an HTTPS Jira base URL");
  const fields = [
    "summary",
    "description",
    "issuetype",
    "parent",
    "priority",
    "created",
    "status",
  ];
  const pointsField = env.JIRA_POINTS_FIELD;
  if (pointsField) {
    if (!/^customfield_[0-9]+$/.test(pointsField))
      throw Error("Expected a Jira custom field ID");
    fields.push(pointsField);
  }
  async function call(path, body) {
    const response = await request(
      JIRA_URL.replace(/\/$/, "") + "/rest/api/3/" + path,
      {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(JIRA_EMAIL + ":" + JIRA_TOKEN).toString("base64"),
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      },
    );
    if (!response.ok) throw Error("Jira returned HTTP " + response.status);
    return response.json();
  }
  const issues = [await call("issue/" + root + "?fields=" + fields.join(","))];
  const seen = new Set([key(issues[0].key)]);
  let parents = [...seen];
  while (parents.length) {
    const batch = parents.splice(0, 40);
    const tokens = new Set();
    let nextPageToken;
    do {
      const page = await call("search/jql", {
        jql: "parent in (" + batch.join(",") + ") ORDER BY key ASC",
        fields,
        maxResults: 100,
        nextPageToken,
      });
      for (const issue of page.issues) {
        if (seen.has(key(issue.key))) continue;
        seen.add(issue.key);
        issues.push(issue);
        if (!issue.fields.issuetype.subtask) parents.push(issue.key);
      }
      nextPageToken = page.nextPageToken;
      if (
        tokens.has(nextPageToken) ||
        (!nextPageToken && page.isLast === false)
      )
        throw Error("Invalid Jira pagination");
      tokens.add(nextPageToken);
    } while (nextPageToken);
  }
  if (pointsField)
    for (const { fields } of issues)
      fields.storyPoints = fields[pointsField] ?? null;
  return { issues };
}
