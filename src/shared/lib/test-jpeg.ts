/** For tests: the beginning of a real JPEG, then `size` bytes, the last `last`. */
export function testJpeg({ width = 2, height = 2, size = 1, last = 0 } = {}) {
  const rest = new Uint8Array(size)
  rest[size - 1] = last
  const start = new DataView(new ArrayBuffer(17))
  start.setUint16(0, 0xffd8)
  // A part to skip, as cameras and browsers write first.
  start.setUint16(2, 0xffe0)
  start.setUint16(4, 4)
  start.setUint16(8, 0xffc0)
  start.setUint16(10, 7)
  start.setUint8(12, 8)
  start.setUint16(13, height)
  start.setUint16(15, width)
  return new Blob([start, rest])
}
