# reeldesk

An open-source Instagram posting desk for videos made with Claude Code. There's no database and no auth: reels live as folders in this repo, and the dashboard reads them from disk.

## Layout

```
channels/
  <channel-id>/
    channel.json          # channel info + ordered list of reels
    reels/
      <reel-id>/
        video.mp4         # 1080x1920 vertical reel
        cover.jpg         # cover / banner
        caption.txt       # ready-to-post IG caption
        reel.json         # metadata: title, hashtags, status, schedule
```

The `status` field in `reel.json` moves through `draft` → `ready` → `scheduled` → `posted`. When a reel is published, fill in `scheduled_at`, `posted_at` and `ig_media_id`.

## Channels

- `ihatereading`: [@ihatereading.in](https://www.instagram.com/ihatereading.in/), reels 34–38 ("Builders Drop")
