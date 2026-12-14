export function buildReelPrompt(channel: string, topic: string, when: string) {
  const slugDate = (when || new Date().toISOString()).slice(0, 10);
  return [
    `Make an Instagram reel for the "${channel}" channel about: ${topic || "<your topic>"}.`,
    ``,
    `1. Hook in the first 2 seconds, then the story, end with "Follow for more, and see you in the next one."`,
    `2. Render a 9:16 MP4 (1080x1920, H.264 + AAC) and a 1080x1920 JPEG cover.`,
    `3. Save them to content/${channel}/${slugDate}-<short-slug>/video.mp4 and banner.jpg`,
    `4. Write the caption (hook first line, a question for comments) and 3-6 hashtags.`,
    `5. Call the reeldesk add_post tool, then show me the caption and cover.`,
    when ? `6. After I say yes, call schedule_post for ${when} in the channel's timezone.` : `6. Do not publish or schedule until I say so.`,
  ].join("\n");
}
