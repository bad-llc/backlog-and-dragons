import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export function prompt(c) {
  if (c.guild)
    return `Paint a ${c.kind} named ${c.name}, using ${c.power} in the realm of ${c.guild}. Show ${c.school} through the action. Use the shared guild motif of ${["blue glass and gold thread", "ruby petals and twilight", "emerald ivy", "bronze flames", "amethyst stars", "silver mist"][c.crest % 6]}. Fantasy book illustration, wide composition, no lettering.`;
  return `Fantasy illustration of a ${c.kind} called ${c.name}, wielding ${c.power}. Jewel-tone woodcut, dramatic silhouette, luminous sky, landscape 3:2, no lettering or border.`;
}
function required(value, name) {
  if (!value) throw Error("Missing " + name);
  return value;
}
function raster(data) {
  const bytes = Buffer.from(required(data, "image data"), "base64");
  const header = bytes.toString("hex", 0, 8);
  const type =
    header === "89504e470d0a1a0a"
      ? "png"
      : header.startsWith("ffd8ff")
        ? "jpeg"
        : bytes.toString("ascii", 8, 12) === "WEBP"
          ? "webp"
          : null;
  if (!type || bytes.length > 25 * 1024 * 1024)
    throw Error("Expected a PNG, JPEG or WebP under 25 MiB");
  return "data:image/" + type + ";base64," + bytes.toString("base64");
}
export async function paint(card, config, env = process.env, request = fetch) {
  const { provider, model } = config;
  if (provider === "svg") return null;
  if (provider === "files")
    return raster(
      await readFile(
        join(required(config.directory, "directory"), card.id + ".png"),
      ),
    );
  const description = prompt(card);
  async function call(url, body, headers = {}, binary = false) {
    const res = await request(url, {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...headers },
      redirect: "error",
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) throw Error(provider + " HTTP " + res.status);
    return binary ? Buffer.from(await res.arrayBuffer()) : res.json();
  }
  if (provider === "openai") {
    const result = await call(
      "https://api.openai.com/v1/images/generations",
      {
        model: required(model, "model"),
        prompt: description,
        size: "1536x1024",
        n: 1,
      },
      {
        Authorization:
          "Bearer " + required(env.OPENAI_API_KEY, "OPENAI_API_KEY"),
      },
    );
    return raster(result.data?.[0]?.b64_json);
  }
  if (provider === "gemini") {
    const result = await call(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(required(model, "model")) +
        ":generateContent",
      {
        contents: [{ parts: [{ text: description }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      },
      { "x-goog-api-key": required(env.GEMINI_API_KEY, "GEMINI_API_KEY") },
    );
    return raster(
      result.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)
        ?.inlineData.data,
    );
  }
  if (provider !== "comfyui") throw Error("Unknown provider");
  const base = required(env.COMFY_URL, "COMFY_URL").replace(/\/$/, "");
  const url = new URL(base);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error("Invalid COMFY_URL");
  const headers = env.COMFY_TOKEN
    ? { Authorization: "Bearer " + env.COMFY_TOKEN }
    : {};
  if (
    headers.Authorization &&
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  )
    throw Error("Use HTTPS for remote ComfyUI tokens");
  let found = false;
  const graph = JSON.parse(
    await readFile(required(config.workflow, "workflow"), "utf8"),
    (_, v) => {
      if (v === "__PROMPT__") {
        found = true;
        return description;
      }
      return v === "__SEED__" ? card.seed : v;
    },
  );
  if (!found) throw Error("Set __PROMPT__ in your API workflow");
  const job = required(
    (await call(base + "/prompt", { prompt: graph }, headers)).prompt_id,
    "job ID",
  );
  for (let i = 0; i < 150; i++) {
    const item = (
      await call(base + "/history/" + encodeURIComponent(job), null, headers)
    )[job];
    if (item?.status?.status_str === "error") throw Error("ComfyUI job failed");
    const outputs = config.output
      ? [item?.outputs?.[config.output]]
      : Object.values(item?.outputs ?? {});
    const image = outputs
      .flatMap((o) => o?.images ?? [])
      .find((x) => x.type === "output");
    if (image) {
      const { filename, subfolder = "", type } = image;
      return raster(
        await call(
          base + "/view?" + new URLSearchParams({ filename, subfolder, type }),
          null,
          headers,
          true,
        ),
      );
    }
    if (item?.status?.completed)
      throw Error("No saved image in workflow output");
    await sleep(2000);
  }
  throw Error("ComfyUI timed out");
}
