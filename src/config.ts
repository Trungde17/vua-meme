/** Các thông số cân bằng game — chỉnh ở đây thay vì rải rác trong code. */
export const CONFIG = {
  /** Số giây cho mỗi vòng */
  roundTime: 10,
  /** Số khung ảnh trên sân */
  choicesPerRound: 3,
  /** Kích thước mỗi khung ảnh meme */
  frameSize: 12.0,
  /** Khoảng cách giữa các khung ảnh (trục X) */
  slotSpacing: 13,
  /** Vị trí Z của hàng khung ảnh */
  slotZ: -5.5,
  padRadius: 2.5,
  playerSpeed: 7,
  playerStart: { x: 0, z: 5.5 },
  /** Tỉ lệ kích thước nhân vật (1 = gốc) */
  playerScale: 0.6,
  arenaHalfSize: 20.5,
  /** Thời gian dừng sau khi chọn (ms) trước vòng tiếp theo */
  resultDelayMs: 1500,
  /** Điểm tối đa của một câu, giữ nguyên trong `pointsGraceTime` giây đầu */
  pointsMax: 100,
  /** Điểm thấp nhất khi trả lời đúng sát lúc hết giờ */
  pointsMin: 20,
  /** Số giây đầu vòng chưa bị trừ điểm */
  pointsGraceTime: 3,
  /** Thông số camera góc nhìn thứ 3 (kiểu PUBG TPP) */
  camera: {
    fov: 65,
    distance: 4.0,
    minDistance: 2.6,
    maxDistance: 6.0,
    /** Độ cao điểm nhìn trên nhân vật (ngang vai/cổ) */
    pivotHeight: 0.95,
    /** Nâng điểm camera nhìn vào cao hơn vai nhân vật: tăng thì nhân vật tụt xuống gần đáy màn hình */
    lookHeightOffset: 0.9,
    /** Lệch sang phải để nhân vật nằm lệch trái khung hình như PUBG */
    shoulderOffset: 0.4,
    /** Âm = camera thấp hơn điểm nhìn, ngước lên */
    defaultPitch: -0.12,
    minPitch: -0.5,
    maxPitch: 0.95,
    sensitivity: 0.0022,
    zoomSpeed: 0.002,
    followSmoothness: 18,
  },
} as const;
