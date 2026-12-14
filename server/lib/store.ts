import { readFile, writeFile, readdir, mkdir, rm, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Channel, Post } from "./types.js";
import { ROOT } from "../env.js";

export const CONTENT_DIR = resolve(ROOT, process.env.CONTENT_DIR ?? "content");
const SAFE = /^[a-z0-9][a-z0-9._-]*$/i;

export function assertSafe(...parts: string[]) {
  for (const p of parts) if (!SAFE.test(p) || p.includes("..")) throw new Error(`Invalid name: "${p}"`);
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

const CHANNELS_FILE = () => join(CONTENT_DIR, "channels.json");

export async function listChannels(): Promise<Channel[]> {
  if (!existsSync(CHANNELS_FILE())) return [];
  return readJson<Channel[]>(CHANNELS_FILE());
}

export async function saveChannels(channels: Channel[]) {
  await mkdir(CONTENT_DIR, { recursive: true });
  await writeFile(CHANNELS_FILE(), JSON.stringify(channels, null, 2) + "\n");
}

export async function getChannel(id: string): Promise<Channel> {
  const channel = (await listChannels()).find((c) => c.id === id);
  if (!channel) throw new Error(`Unknown channel: ${id}`);
  return channel;
}

export async function upsertChannel(channel: Channel): Promise<Channel> {
  assertSafe(channel.id);
  const all = await listChannels();
  const i = all.findIndex((c) => c.id === channel.id);
  if (i === -1) all.push(channel);
  else all[i] = channel;
  await saveChannels(all);
  await mkdir(join(CONTENT_DIR, channel.id), { recursive: true });
  return channel;
}

export async function updateChannel(id: string, patch: Partial<Channel>): Promise<Channel> {
  const current = await getChannel(id);
  return upsertChannel({ ...current, ...patch, id });
}

export async function removeChannel(id: string, opts: { deleteFiles?: boolean } = {}) {
  assertSafe(id);
  const all = await listChannels();
  if (!all.some((c) => c.id === id)) throw new Error(`Unknown channel: ${id}`);
  await saveChannels(all.filter((c) => c.id !== id));
  if (opts.deleteFiles) await rm(join(CONTENT_DIR, id), { recursive: true, force: true });
}

export function postDir(channel: string, slug: string) {
  assertSafe(channel, slug);
  return join(CONTENT_DIR, channel, slug);
}

export async function getPost(channel: string, slug: string): Promise<Post> {
  return readJson<Post>(join(postDir(channel, slug), "post.json"));
}

export async function savePost(post: Post): Promise<Post> {
  const dir = postDir(post.channel, post.slug);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "post.json"), JSON.stringify(post, null, 2) + "\n");
  return post;
}

export async function updatePost(channel: string, slug: string, patch: Partial<Post>) {
  const current = await getPost(channel, slug);
  const next = { ...current, ...patch, id: current.id, channel, slug } as Post;
  for (const k of Object.keys(next) as (keyof Post)[]) if (next[k] === undefined) delete next[k];
  return savePost(next);
}

export async function deletePostFiles(channel: string, slug: string) {
  await rm(postDir(channel, slug), { recursive: true, force: true });
}

export async function writePostFile(channel: string, slug: string, name: string, data: Uint8Array) {
  assertSafe(name);
  const dir = postDir(channel, slug);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), data);
}

export async function copyIntoPost(channel: string, slug: string, name: string, sourcePath: string) {
  assertSafe(name);
  const dir = postDir(channel, slug);
  await mkdir(dir, { recursive: true });
  await copyFile(sourcePath, join(dir, name));
}

export function postExists(channel: string, slug: string) {
  return existsSync(postDir(channel, slug));
}

export async function listPosts(channel?: string): Promise<Post[]> {
  const channels = channel ? [channel] : (await listChannels()).map((c) => c.id);
  const posts: Post[] = [];
  for (const ch of channels) {
    const entries = await readdir(join(CONTENT_DIR, ch), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        posts.push(await getPost(ch, entry.name));
      } catch {
        // folder without a post.json yet: Claude is still rendering, skip it
      }
    }
  }
  const when = (p: Post) => p.scheduledAt ?? p.publishedAt ?? p.createdAt;
  return posts.sort((a, b) => when(b).localeCompare(when(a)));
}

export function slugify(text: string, max = 48) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[.]/g, "-")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, max)
      .replace(/-$/, "") || "reel"
  );
}

export function uniqueSlug(channel: string, base: string) {
  let slug = base;
  for (let i = 2; postExists(channel, slug); i++) slug = `${base}-${i}`;
  return slug;
}
