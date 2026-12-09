/** Các thông số cân bằng game — chỉnh ở đây thay vì rải rác trong code. */
export const CONFIG = {
  /** Số giây cho mỗi vòng */
  roundTime: 10,
  /** Số khung ảnh trên sân */
  choicesPerRound: 3,
  /** Kích thước mỗi khung ảnh meme */
  frameSize: 12.0,
  /** Màn hình hẹp (điện thoại dựng dọc) thì khung ảnh tự thu nhỏ cho vừa, nhưng không nhỏ hơn mức này */
  minFrameSize: 4.5,
  /** Khoảng cách giữa các khung ảnh (trục X) */
  slotSpacing: 13,
  /** Vị trí Z của hàng khung ảnh */
  slotZ: -5.5,
  padRadius: 2.5,
  playerSpeed: 7,
  playerStart: { x: 0, z: 5.5 },
  /** Tỉ lệ kích thước nhân vật (1 = gốc) */
  playerScale: 0.6,
  /** Màn hình nhỏ (điện thoại, dọc hoặc ngang) */
  smallScreen: {
    /** Cạnh ngắn của màn hình (px) nhỏ hơn mức này thì coi là điện thoại */
    maxShortSide: 500,
    /** Tỉ lệ kích thước nhân vật trên điện thoại */
    playerScale: 0.38,
    /** Nâng các khung ảnh đáp án lên cao thêm đoạn này */
    boardLift: 1,
  },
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
    /**
     * Màn hình hẹp hơn tỉ lệ này (vd. điện thoại dựng dọc) thì mở rộng góc nhìn
     * để vẫn thấy đủ các khung ảnh, nhưng không vượt quá `maxFov` độ.
     */
    minAspect: 1.3,
    maxFov: 100,
  },
  /** Điều khiển cảm ứng */
  touch: {
    /** Bán kính joystick ảo (px): kéo xa hơn vẫn tính là tối đa */
    joystickRadius: 50,
    /** Đẩy joystick nhẹ hơn tỉ lệ này (0..1) thì đứng yên */
    joystickDeadZone: 0.15,
    /** Hệ số xoay camera khi vuốt so với chuột */
    lookScale: 1.6,
    /** Hệ số zoom khi chụm / mở 2 ngón (tính theo px khoảng cách ngón tay) */
    pinchZoomScale: 4,
  },
} as const;
