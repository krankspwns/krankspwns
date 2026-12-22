// Hosted Chrome runners have no GPU and no longer fall back to software
// WebGL automatically. Opt in only for these local 3D game tests.
module.exports = {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
};
