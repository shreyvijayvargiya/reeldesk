import type { PublishProvider } from "./types.js";
import { uploadPost } from "./upload-post.js";

const providers: Record<string, PublishProvider> = {
  "upload-post": uploadPost,
  // "meta": metaGraph, "zernio": zernio, "postiz": postiz
};

export function getProvider(): PublishProvider {
  const name = process.env.PUBLISH_PROVIDER ?? "upload-post";
  const provider = providers[name];
  if (!provider) throw new Error(`No provider called "${name}"`);
  return provider;
}
