/**
 * libvips writes an image it must read out of order to a file in the temp folder once it passes 100 MB of pixels. A
 * resized animation is read that way, and all its frames count: 90 frames at 1440 by 946 came to 630 MB, more than the
 * 500 MB a function on Vercel has there, so the two longest of five GIFs dropped on a slide show failed with "No space
 * left on device" (Bernardo, Dec 28, 2026). The frames are kept in memory instead. How much that may be is bounded in
 * ./animation: a smaller size is made a few frames at a time and held at its own size, at most 1 GB, and animations
 * take their turns, so one stays inside the function's 2 GB (the project's setting on Vercel, read Dec 28, 2026).
 *
 * libvips reads this once, at the first image it opens, so this file is imported before anything opens one.
 */
process.env.VIPS_DISC_THRESHOLD ??= "2g";

export {};
