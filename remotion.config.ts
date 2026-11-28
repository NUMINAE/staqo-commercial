import { Config } from "@remotion/cli/config";
import { existsSync } from "node:fs";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
Config.setDelayRenderTimeoutInMilliseconds(180000);

/*
 * GPU rendering. On Windows/macOS desktops "angle" renders WebGL on the
 * graphics card (much faster). Headless Linux servers without a GPU fall
 * back to "swangle" (software). Override with REMOTION_GL=angle|swangle|egl|vulkan.
 */
const gl = process.env.REMOTION_GL ?? (process.platform === "linux" ? "swangle" : "angle");
Config.setChromiumOpenGlRenderer(gl as "angle" | "swangle" | "egl" | "vulkan");
if (process.platform === "linux" && existsSync("/usr/bin/google-chrome")) Config.setBrowserExecutable("/usr/bin/google-chrome");
