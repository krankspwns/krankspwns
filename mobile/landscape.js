// Let the scene fill the whole window. The WebView needs actual
// landscape bounds so CSS media queries and 3D canvas sizing agree with touch.
function gameFrame(width, height) {
  if (width >= height) return { width, height };
  const offset = (height - width) / 2;
  return {
    width: height, height: width,
    left: -offset, top: offset,
    transform: [{ rotate: '90deg' }],
  };
}

// The portrait fallback rotates the page clockwise. Rotate physical insets
// into page coordinates too, so only interactive content needs padding.
function gameInsets({ left, right, top, bottom }, portrait) {
  return portrait ? { left: top, right: bottom, top: right, bottom: left } : { left, right, top, bottom };
}

module.exports = { gameFrame, gameInsets };
