import { readFileSync, writeFileSync } from "node:fs";

const USERNAME = "SujalXplores";
const RSS_URL = "https://sujalshah.tech/rss.xml"; // Update if your feed is /feed.xml
const TOKEN = process.env.GITHUB_TOKEN;

async function fetchExternalPRs(limit = 5) {
  const query = encodeURIComponent(
    `is:pr is:merged author:${USERNAME} -user:${USERNAME}`
  );
  const res = await fetch(
    `https://api.github.com/search/issues?q=${query}&sort=updated&order=desc&per_page=${limit}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      },
    }
  );

  if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
  const data = await res.json();

  return data.items.map((pr) => {
    const repo = pr.repository_url.replace("https://api.github.com/repos/", "");
    const title = pr.title.replace(/\s+/g, " ").trim();
    return `- [${repo}#${pr.number}](${pr.html_url}): ${title}`;
  });
}

async function fetchLatestPosts(limit = 3) {
  const res = await fetch(RSS_URL);
  if (!res.ok) throw new Error(`RSS fetch error: ${res.status}`);
  const xml = await res.text();

  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, limit);
  const clean = (str) =>
    str
      .replace(/^<!\[CDATA\[|\]\]>$/g, "")
      .replace(/\s+/g, " ")
      .trim();

  return items
    .map(([, block]) => {
      const title = block.match(/<title>([\s\S]*?)<\/title>/)?.[1];
      const link = block.match(/<link>([\s\S]*?)<\/link>/)?.[1];
      return title && link ? `- [${clean(title)}](${clean(link)})` : null;
    })
    .filter(Boolean);
}

function replaceSection(content, tag, lines) {
  if (!lines.length) return content;
  const regex = new RegExp(
    `(<!-- ${tag}:START -->)[\\s\\S]*?(<!-- ${tag}:END -->)`
  );
  return content.replace(regex, `$1\n${lines.join("\n")}\n$2`);
}

async function main() {
  let readme = readFileSync("README.md", "utf8");

  try {
    const prs = await fetchExternalPRs(5);
    readme = replaceSection(readme, "OSS", prs);
  } catch (err) {
    console.warn("Skipping OSS update:", err.message);
  }

  try {
    const posts = await fetchLatestPosts(3);
    readme = replaceSection(readme, "WRITING", posts);
  } catch (err) {
    console.warn("Skipping Writing update:", err.message);
  }

  writeFileSync("README.md", readme);
}

main();