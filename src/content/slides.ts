import type {
  ImageLayoutPresetConfig,
  ImageLayoutPresetId,
  SharedAssetSlotId,
  SlideCustomImageLayoutConfig,
  SlideDefinition,
  SlidePairTransitionConfig
} from '../types/survey';

export const SURVEY_COUNT_SCALE_CONFIG = {
  minSize: 120,
  maxSize: 280,
  minCount: 0,
  maxCount: 40,
  bounceScale: 1.12,
  bounceDurationMs: 200
} as const;

export const SURVEY_DURATION_MS = 150_000;
export const SURVEY_GRACE_MS = 15_000;

/**
 * Tọa độ & kích thước chuẩn (1920×1080, lề 80px, vùng nội dung 1760×760)
 * cho bố cục ảnh tích hợp của S2 (Liên hệ), S6 (Bệ phóng), S7 (Lực cản), S8 (Định hướng hành động).
 */
export const imageLayouts: Record<number, SlideCustomImageLayoutConfig> = {
  2: {
    slide: 2,
    canvasWidth: 1920,
    canvasHeight: 1080,
    marginX: 80,
    contentWidth: 1760,
    contentHeight: 760,
    gridWidth: 1210,
    cardWidth: 589,
    cardHeight: 364,
    imageColWidth: 518,
    gapX: 32,
    gapY: 32,
    frames: [
      {
        slotId: 'slide2_main',
        x: 1242,
        y: 0,
        width: 518,
        height: 364,
        alignedRow: 0,
        badgeText: 'Minh họa',
        badgeTone: 'jade',
        revealStep: 2
      },
      {
        slotId: 'slide2_f2',
        x: 1242,
        y: 396,
        width: 518,
        height: 364,
        alignedRow: 1,
        badgeText: 'Minh họa',
        badgeTone: 'crimson',
        revealStep: 4
      }
    ]
  },
  6: {
    slide: 6,
    canvasWidth: 1920,
    canvasHeight: 1080,
    marginX: 80,
    contentWidth: 1760,
    contentHeight: 760,
    columns: 3,
    colWidth: 560,
    gapX: 40,
    gapY: 18,
    frames: [
      {
        slotId: 'slide6_main',
        colIndex: 0,
        x: 0,
        y: 0,
        width: 560,
        height: 340,
        badgeText: 'Minh họa',
        badgeTone: 'jade',
        revealStep: 1
      },
      {
        slotId: 'slide6_f2',
        colIndex: 1,
        x: 600,
        y: 0,
        width: 560,
        height: 340,
        badgeText: 'Minh họa',
        badgeTone: 'jade',
        revealStep: 2
      },
      {
        slotId: 'slide6_f3',
        colIndex: 2,
        x: 1200,
        y: 0,
        width: 560,
        height: 340,
        badgeText: 'Minh họa',
        badgeTone: 'jade',
        revealStep: 3
      }
    ]
  },
  7: {
    slide: 7,
    canvasWidth: 1920,
    canvasHeight: 1080,
    marginX: 80,
    contentWidth: 1760,
    contentHeight: 760,
    columns: 3,
    colWidth: 560,
    gapX: 40,
    gapY: 32,
    frames: [
      {
        slotId: 'slide7_main',
        colIndex: 0,
        x: 0,
        y: 412,
        width: 560,
        height: 300,
        badgeText: 'Minh chứng',
        badgeTone: 'crimson',
        revealStep: 1
      },
      {
        slotId: 'slide7_f2',
        colIndex: 1,
        x: 600,
        y: 412,
        width: 560,
        height: 300,
        badgeText: 'Minh chứng',
        badgeTone: 'crimson',
        revealStep: 2
      },
      {
        slotId: 'slide7_f3',
        colIndex: 2,
        x: 1200,
        y: 412,
        width: 560,
        height: 300,
        badgeText: 'Minh chứng',
        badgeTone: 'crimson',
        revealStep: 3
      }
    ]
  },
  8: {
    slide: 8,
    canvasWidth: 1920,
    canvasHeight: 1080,
    marginX: 80,
    contentWidth: 1760,
    contentHeight: 760,
    columns: 2,
    colWidth: 840,
    gapX: 80,
    gapY: 16,
    frames: [
      {
        slotId: 'slide8_main',
        colIndex: 0,
        x: 0,
        y: 0,
        width: 840,
        height: 400,
        minHeight: 360,
        badgeText: 'Minh họa',
        badgeTone: 'jade',
        revealStep: 1
      },
      {
        slotId: 'slide8_f2',
        colIndex: 1,
        x: 920,
        y: 0,
        width: 840,
        height: 400,
        minHeight: 360,
        badgeText: 'Minh họa',
        badgeTone: 'crimson',
        revealStep: 2
      }
    ]
  }
};

/**
 * Danh sách slot ảnh chính cho các slide có khung ảnh mặc định.
 */
export const CORE_ASSET_SLOTS: SharedAssetSlotId[] = [
  'slide1_hero',
  'slide2_main',
  'slide3_main',
  'slide6_main',
  'slide7_main',
  'slide8_main',
  'slide9_main',
  'slide10_main',
  'slide12_main'
];

/**
 * Toàn bộ slot ảnh hợp lệ cho các khung đơn và bố cục đa khung (tối đa 4 khung/slide, 12 slide).
 */
export const ALLOWED_ASSET_SLOTS: SharedAssetSlotId[] = [
  'slide1_hero', 'slide1_f2', 'slide1_f3', 'slide1_f4',
  'slide2_main', 'slide2_f2', 'slide2_f3', 'slide2_f4',
  'slide3_main', 'slide3_f2', 'slide3_f3', 'slide3_f4',
  'slide4_main',
  'slide5_main', 'slide5_f2', 'slide5_f3', 'slide5_f4',
  'slide6_main', 'slide6_f2', 'slide6_f3', 'slide6_f4',
  'slide7_main', 'slide7_f2', 'slide7_f3', 'slide7_f4',
  'slide8_main', 'slide8_f2', 'slide8_f3', 'slide8_f4',
  'slide9_main', 'slide9_f2', 'slide9_f3', 'slide9_f4',
  'slide10_main', 'slide10_f2', 'slide10_f3', 'slide10_f4',
  'slide11_main', 'slide11_f2', 'slide11_f3', 'slide11_f4',
  'slide12_main', 'slide12_f2', 'slide12_f3', 'slide12_f4'
];

export const EXTRA_SLIDE_SLOT_META: Record<
  number,
  { slotId: SharedAssetSlotId; hint: string }
> = {
  5: { slotId: 'slide5_main', hint: 'ảnh nền mờ nhẹ không che biểu đồ' },
  11: { slotId: 'slide11_main', hint: 'ảnh nền mờ nhẹ không che biểu đồ' }
};

/**
 * Bộ mẫu bố cục ảnh dùng chung (tọa độ % trên khung 16:9).
 * Toàn bộ slide đọc cấu hình từ đây để đồng bộ giữa Trình sửa & Màn Chiếu.
 */
export const IMAGE_LAYOUT_PRESETS: Record<ImageLayoutPresetId, ImageLayoutPresetConfig> = {
  none: {
    id: 'none',
    code: 0,
    label: 'Không ảnh',
    shortLabel: 'Không ảnh',
    description: 'Giữ nguyên bố cục chữ & họa tiết gốc, không hiện khung ảnh.',
    frameCount: 0,
    frameBoxesPct: [],
    defaultRevealEffect: 'float-in'
  },
  'bg-blur': {
    id: 'bg-blur',
    code: 1,
    label: 'Ảnh nền mờ',
    shortLabel: 'Nền mờ',
    description: '1 ảnh tràn nền làm mờ dịu, chỉnh được độ mờ và độ sáng.',
    frameCount: 1,
    frameBoxesPct: [{ x: 0, y: 0, w: 100, h: 100 }],
    defaultRevealEffect: 'float-in'
  },
  'side-large': {
    id: 'side-large',
    code: 2,
    label: 'Ảnh lớn bên cạnh',
    shortLabel: 'Ảnh cạnh',
    description: '1 ảnh lớn bên trái hoặc phải nội dung.',
    frameCount: 1,
    frameBoxesPct: [{ x: 60, y: 14, w: 35, h: 72 }],
    defaultRevealEffect: 'wipe'
  },
  'strip-3': {
    id: 'strip-3',
    code: 3,
    label: 'Dải 3 ảnh',
    shortLabel: 'Dải 3 ảnh',
    description: '3 khung ảnh đặt ngang gọn dưới nội dung chính.',
    frameCount: 3,
    frameBoxesPct: [
      { x: 5, y: 66, w: 28, h: 22 },
      { x: 36, y: 66, w: 28, h: 22 },
      { x: 67, y: 66, w: 28, h: 22 }
    ],
    defaultRevealEffect: 'float-in'
  },
  'grid-2x2': {
    id: 'grid-2x2',
    code: 4,
    label: 'Lưới 2×2',
    shortLabel: 'Lưới 2×2',
    description: 'Tối đa 4 ảnh xếp lưới 2×2 kèm chú thích nguồn ảnh.',
    frameCount: 4,
    frameBoxesPct: [
      { x: 58, y: 16, w: 18, h: 33 },
      { x: 78, y: 16, w: 18, h: 33 },
      { x: 58, y: 53, w: 18, h: 33 },
      { x: 78, y: 53, w: 18, h: 33 }
    ],
    defaultRevealEffect: 'zoom-pop'
  },
  'photo-quote': {
    id: 'photo-quote',
    code: 5,
    label: 'Ảnh + trích dẫn lớn',
    shortLabel: 'Ảnh + Trích dẫn',
    description: '1 ảnh nổi bật kèm khung chú thích / trích dẫn khổ lớn.',
    frameCount: 1,
    frameBoxesPct: [{ x: 58, y: 16, w: 37, h: 52 }],
    defaultRevealEffect: 'float-in'
  },
  carousel: {
    id: 'carousel',
    code: 6,
    label: 'Phim lật theo bước',
    shortLabel: 'Phim lật',
    description: 'Nhiều ảnh lần lượt lật theo bước hiệu ứng khi bấm Sau ▶.',
    frameCount: 4,
    frameBoxesPct: [
      { x: 60, y: 16, w: 35, h: 68 },
      { x: 60, y: 16, w: 35, h: 68 },
      { x: 60, y: 16, w: 35, h: 68 },
      { x: 60, y: 16, w: 35, h: 68 }
    ],
    defaultRevealEffect: 'zoom-pop'
  }
};

export const IMAGE_LAYOUT_PRESET_LIST: ImageLayoutPresetConfig[] = [
  IMAGE_LAYOUT_PRESETS.none,
  IMAGE_LAYOUT_PRESETS['side-large'],
  IMAGE_LAYOUT_PRESETS['strip-3'],
  IMAGE_LAYOUT_PRESETS['grid-2x2']
];

const ALL_EDITABLE_PRESETS: ImageLayoutPresetId[] = [
  'none',
  'side-large',
  'strip-3',
  'grid-2x2'
];

/**
 * CẤU TRÚC 12 SLIDE — NGỮ VĂN 12
 */
export const SLIDES: SlideDefinition[] = [
  {
    number: 1,
    shortName: 'Bìa',
    partIndex: 0,
    partLabel: 'Mở đề',
    sealLabel: 'MỞ ĐỀ',
    title:
      'Công nghệ số và mạng xã hội – "Bệ phóng" hay "Lực cản" đối với hành trình gìn giữ bản sắc văn hóa dân tộc của người trẻ?',
    subtitle: 'Tiết Nói và Nghe – Ngữ văn 12 | Nhóm 12A2',
    videoUrl: '',
    stepsCount: 0,
    stepPreviews: [],
    transitionType: 'morph-cover',
    transitionMode: 'fade-through',
    effects: {
      disabled: false,
      titleWordReveal: true,
      parallax: true,
      speed: 'slow'
    },
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide1_hero',
      hint: 'họa tiết trống đồng / hoa văn Việt Nam'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide1_hero', 'slide1_f2', 'slide1_f3', 'slide1_f4']
  },
  {
    number: 2,
    shortName: 'Đời sống trẻ',
    partIndex: 1,
    partLabel: 'PHẦN 1',
    sealLabel: 'PHẦN 1',
    title: 'Liên hệ đời sống giới trẻ',
    stepsCount: 4,
    stepPreviews: [
      'Học tập',
      'Đời sống',
      'Thách thức',
      'Trách nhiệm'
    ],
    transitionType: 'morph-cover-to-p1',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'zoom-pop',
      staggerMs: 100,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's2-1',
        layoutId: 'card-1',
        title: 'Học tập',
        description: 'Dễ dàng tìm hiểu lịch sử, phong tục, truyền thống dân tộc',
        accent: 'jade'
      },
      {
        id: 's2-2',
        layoutId: 'card-2',
        title: 'Đời sống',
        description: 'Lan tỏa, hiểu hơn về áo dài, ẩm thực, lễ hội, tiếng Việt',
        accent: 'gold'
      },
      {
        id: 's2-3',
        layoutId: 'card-3',
        title: 'Thách thức',
        description:
          'Dùng thiếu chọn lọc dễ chạy theo xu hướng ngoại lai, thiếu kiểm soát, lãng quên giá trị truyền thống',
        accent: 'crimson'
      },
      {
        id: 's2-4',
        layoutId: 'card-4',
        title: 'Trách nhiệm',
        description: 'Người trẻ quyết định tương lai văn hóa dân tộc',
        accent: 'ink'
      }
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide2_main',
      hint: 'người trẻ tìm hiểu văn hóa trên thiết bị số'
    },
    defaultImageLayout: 'grid-2x2',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide2_main', 'slide2_f2', 'slide2_f3', 'slide2_f4']
  },
  {
    number: 3,
    shortName: 'Không gian số',
    partIndex: 1,
    partLabel: 'PHẦN 1',
    sealLabel: 'PHẦN 1',
    title: 'Mức độ phổ biến của không gian số',
    stepsCount: 3,
    stepPreviews: [
      'Khoảng 78 triệu người dùng Internet (~80% dân số)',
      '~70 triệu danh tính mạng xã hội',
      'Dùng mạng xã hội hơn 2 giờ mỗi ngày'
    ],
    transitionType: 'push-horizontal',
    transitionMode: 'slide-push',
    effects: {
      disabled: false,
      revealEffect: 'count-up',
      staggerMs: 110,
      parallax: true,
      speed: 'medium'
    },
    stats4: [
      { valueText: 'Khoảng 78 triệu', label: 'người dùng Internet (~80% dân số)' },
      { valueText: '~70 triệu', label: 'danh tính mạng xã hội' },
      { valueText: 'hơn 2 giờ/ngày', label: 'Dùng mạng xã hội trung bình' }
    ],
    footnote: 'DataReportal – Digital 2024: Vietnam',
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide3_main',
      hint: 'hình ảnh người trẻ sử dụng mạng xã hội'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide3_main', 'slide3_f2', 'slide3_f3', 'slide3_f4']
  },
  {
    number: 4,
    shortName: 'QR khảo sát',
    partIndex: 2,
    partLabel: 'PHẦN 2',
    sealLabel: 'PHẦN 2',
    title: 'Khảo sát nhanh',
    subtitle: 'Quét 1 mã · Phần 1 (3 câu) → Phần 2 (cam kết)',
    stepsCount: 0,
    stepPreviews: [],
    transitionType: 'zoom-qr',
    transitionMode: 'fade-through',
    effects: {
      disabled: false,
      revealEffect: 'zoom-pop',
      speed: 'medium'
    },
    surveyQuestions: [
      '① Bạn dùng mạng xã hội bao lâu mỗi ngày?',
      '② Bạn có xem nội dung văn hóa Việt trên mạng xã hội không?',
      '③ Mạng xã hội là bệ phóng hay lực cản?'
    ],
    speakerNotes: '',
    verificationNotes: '',
    defaultImageLayout: 'none',
    allowedImageLayouts: ['none'],
    imageFrameSlotIds: [],
    imageLayoutLockedReason:
      'Slide 4 chứa mã QR tĩnh kích thước lớn — không chèn ảnh để đảm bảo học sinh quét ổn định.'
  },
  {
    number: 5,
    shortName: 'KQ khảo sát',
    partIndex: 2,
    partLabel: 'PHẦN 2',
    sealLabel: 'PHẦN 2',
    title: 'Kết quả Khảo sát',
    stepsCount: 4,
    stepPreviews: [
      'Biểu đồ 1: Giờ dùng mạng xã hội',
      'Biểu đồ 2: Xem nội dung văn hóa Việt',
      'Biểu đồ 3: Quan điểm của lớp',
      'Câu kết khảo sát'
    ],
    transitionType: 'morph-survey-to-chart',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 100,
      chartGrow: true,
      parallax: true,
      speed: 'medium'
    },
    chartTitles4: [
      'Giờ dùng mạng xã hội',
      'Xem nội dung văn hóa Việt',
      'Quan điểm của lớp'
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide5_main',
      hint: 'ảnh nền mờ nhẹ không che biểu đồ'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide5_main', 'slide5_f2', 'slide5_f3', 'slide5_f4']
  },
  {
    number: 6,
    shortName: 'Bệ phóng',
    partIndex: 3,
    partLabel: 'PHẦN 3a',
    sealLabel: 'PHẦN 3',
    title: 'Mặt "Bệ phóng": Làm mới & lan tỏa bản sắc',
    stepsCount: 3,
    stepPreviews: [
      'Âm nhạc',
      'Trang phục & điện ảnh',
      'Giá trị'
    ],
    transitionType: 'morph-cards',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 100,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's6-1',
        layoutId: 'card-1',
        title: 'Âm nhạc',
        description:
          'Để Mị nói cho mà nghe (2019), Bắc Bling (2024), Phù Đổng Thiên Vương (2025)',
        accent: 'jade'
      },
      {
        id: 's6-2',
        layoutId: 'card-2',
        title: 'Trang phục & điện ảnh',
        description:
          'Phong trào Việt phục, áo dài; phim lịch sử Đào, phở và piano (2024), Mưa đỏ (2025)',
        accent: 'jade'
      },
      {
        id: 's6-3',
        layoutId: 'card-3',
        title: 'Giá trị',
        description: 'Gần gũi với người trẻ, mở rộng độ lan tỏa văn hóa dân tộc',
        accent: 'jade'
      }
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide6_main',
      hint: 'âm nhạc dân gian đương đại / Việt phục / điện ảnh lịch sử'
    },
    defaultImageLayout: 'strip-3',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide6_main', 'slide6_f2', 'slide6_f3', 'slide6_f4']
  },
  {
    number: 7,
    shortName: 'Lực cản',
    partIndex: 3,
    partLabel: 'PHẦN 3b',
    sealLabel: 'PHẦN 3',
    title: 'Mặt "Lực cản": Nguy cơ phai nhạt & lệch chuẩn',
    stepsCount: 3,
    stepPreviews: [
      'Ngôn ngữ',
      'Sáng tạo thiếu chuẩn',
      'Thông tin sai lệch'
    ],
    transitionType: 'morph-cards-dusk',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 100,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's7-1',
        layoutId: 'card-1',
        title: 'Ngôn ngữ',
        description:
          'Tiếng lóng, viết tắt, ngôn ngữ mạng thiếu chuẩn mực ảnh hưởng sự trong sáng của tiếng Việt',
        accent: 'crimson'
      },
      {
        id: 's7-2',
        layoutId: 'card-2',
        title: 'Sáng tạo thiếu chuẩn',
        description:
          '"Câu view" bằng nội dung phản cảm, xuyên tạc hoặc thiếu tôn trọng di tích, lễ hội, trang phục truyền thống',
        accent: 'crimson'
      },
      {
        id: 's7-3',
        layoutId: 'card-3',
        title: 'Thông tin sai lệch',
        description:
          'Tin giả, thông tin sai lệch về lịch sử – văn hóa lan nhanh khi chưa kiểm chứng',
        accent: 'crimson'
      }
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide7_main',
      hint: 'người trẻ dùng mạng xã hội / cảnh báo thông tin sai lệch'
    },
    defaultImageLayout: 'strip-3',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide7_main', 'slide7_f2', 'slide7_f3', 'slide7_f4']
  },
  {
    number: 8,
    shortName: 'Định hướng',
    partIndex: 4,
    partLabel: 'PHẦN 4a',
    sealLabel: 'PHẦN 4',
    title: 'Định hướng hành động cho người trẻ',
    stepsCount: 2,
    stepPreviews: [
      'Cột A: Nâng cao "bộ lọc" văn hóa & tư duy phản biện',
      'Cột B: Từ "tiêu thụ thụ động" sang "sáng tạo có trách nhiệm"'
    ],
    transitionType: 'morph-scale-to-cols',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 110,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's8-a',
        layoutId: 'scale-pan-left',
        title: 'A. Nâng cao "bộ lọc" văn hóa & tư duy phản biện',
        description:
          'Tìm nguồn chính thống; tỉnh táo trước trào lưu lệch chuẩn, lai căng, thương mại hóa thiếu tôn trọng giá trị gốc',
        accent: 'jade'
      },
      {
        id: 's8-b',
        layoutId: 'scale-pan-right',
        title: 'B. Từ "tiêu thụ thụ động" sang "sáng tạo có trách nhiệm"',
        description:
          'Dùng video ngắn, podcast, đồ họa, AI, chuyển đổi số kể chuyện văn hóa nhưng giữ đúng tinh thần cốt lõi',
        accent: 'crimson'
      }
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide8_main',
      hint: 'lễ hội truyền thống / sáng tạo nội dung số văn hóa'
    },
    defaultImageLayout: 'strip-3',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide8_main', 'slide8_f2', 'slide8_f3', 'slide8_f4']
  },
  {
    number: 9,
    shortName: '4 việc làm ngay',
    partIndex: 4,
    partLabel: 'PHẦN 4b',
    sealLabel: 'PHẦN 4',
    title: 'Từ nhận thức đến hành động: 4 việc làm ngay',
    stepsCount: 4,
    stepPreviews: [
      'Theo dõi ít nhất 1 kênh chính thống về văn hóa, lịch sử Việt Nam',
      'Chia sẻ hoặc tạo 1 nội dung văn hóa đúng nguồn, có trách nhiệm',
      'Dùng tiếng Việt chuẩn mực khi đăng bài, bình luận',
      'Giảm 30 phút lướt mạng vô thức mỗi ngày'
    ],
    transitionType: 'morph-cards',
    transitionMode: 'fade-through',
    effects: {
      disabled: false,
      revealEffect: 'zoom-pop',
      staggerMs: 100,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's9-1',
        title: 'Việc 1',
        description: 'Theo dõi ít nhất 1 kênh chính thống về văn hóa, lịch sử Việt Nam',
        accent: 'jade'
      },
      {
        id: 's9-2',
        title: 'Việc 2',
        description: 'Chia sẻ hoặc tạo 1 nội dung văn hóa đúng nguồn, có trách nhiệm',
        accent: 'gold'
      },
      {
        id: 's9-3',
        title: 'Việc 3',
        description: 'Dùng tiếng Việt chuẩn mực khi đăng bài, bình luận',
        accent: 'crimson'
      },
      {
        id: 's9-4',
        title: 'Việc 4',
        description: 'Giảm 30 phút lướt mạng vô thức mỗi ngày',
        accent: 'ink'
      }
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide9_main',
      hint: 'người trẻ theo dõi, sáng tạo nội dung văn hóa chuẩn mực'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide9_main', 'slide9_f2', 'slide9_f3', 'slide9_f4']
  },
  {
    number: 10,
    shortName: 'Cùng đồng hành',
    partIndex: 4,
    partLabel: 'PHẦN 4c',
    sealLabel: 'PHẦN 4',
    title: 'Cùng đồng hành',
    stepsCount: 3,
    stepPreviews: [
      'Gia đình',
      'Nhà trường',
      'Bản thân người trẻ'
    ],
    transitionType: 'morph-cards',
    transitionMode: 'fade-through',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 100,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's10-1',
        title: 'Gia đình',
        description: 'kể chuyện, giữ nếp sống và phong tục',
        accent: 'gold'
      },
      {
        id: 's10-2',
        title: 'Nhà trường',
        description: 'tổ chức hoạt động trải nghiệm, hướng dẫn tìm nguồn tin đáng tin cậy',
        accent: 'jade'
      },
      {
        id: 's10-3',
        title: 'Bản thân người trẻ',
        description: 'chủ động chọn lọc, sáng tạo và lan tỏa',
        accent: 'crimson'
      }
    ],
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide10_main',
      hint: 'gia đình, nhà trường và người trẻ cùng gìn giữ văn hóa'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide10_main', 'slide10_f2', 'slide10_f3', 'slide10_f4']
  },
  {
    number: 11,
    shortName: 'KQ KS2',
    partIndex: 4,
    partLabel: 'PHẦN 4d',
    sealLabel: 'PHẦN 4',
    title: 'Kết quả Khảo sát 2: Cam kết hành động',
    stepsCount: 2,
    stepPreviews: [
      'Biểu đồ cam kết hành động của lớp',
      'Tổng kết cam kết'
    ],
    transitionType: 'morph-survey-to-chart',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 100,
      chartGrow: true,
      parallax: true,
      speed: 'medium'
    },
    chartTitle11: 'Cam kết hành động tuần này',
    commitSummaryPrefix11: 'Cả lớp cùng cam kết',
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide11_main',
      hint: 'ảnh nền mờ nhẹ không che biểu đồ'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide11_main', 'slide11_f2', 'slide11_f3', 'slide11_f4']
  },
  {
    number: 12,
    shortName: 'Ý nghĩa & Kết',
    partIndex: 5,
    partLabel: 'PHẦN 5',
    sealLabel: 'PHẦN 5',
    title: 'Ý nghĩa thuyết trình & Kết thúc',
    stepsCount: 5,
    stepPreviews: [
      'Ý nghĩa với tuổi trẻ',
      'Thông điệp',
      'Từ khóa 1: Bản lĩnh',
      'Từ khóa 2: Đối thoại',
      'Từ khóa 3: Bản sắc & Nguồn ảnh'
    ],
    transitionType: 'morph-meanings-to-close',
    transitionMode: 'morph',
    effects: {
      disabled: false,
      revealEffect: 'stagger',
      staggerMs: 110,
      keywordGlow: true,
      parallax: true,
      speed: 'medium'
    },
    cards: [
      {
        id: 's11-1',
        title: 'Ý nghĩa với tuổi trẻ',
        description:
          'Rèn bản lĩnh diễn đạt, tư duy lập luận đa chiều; tạo không gian đối thoại, lan tỏa giá trị thành hành động chung',
        accent: 'jade'
      }
    ],
    bottomStripLabel: 'Thông điệp',
    bottomLine:
      'Công nghệ là cơ hội lẫn thách thức — tận dụng thông minh để giữ gìn và quảng bá bản sắc Việt',
    speakerNotes: '',
    verificationNotes: '',
    imageSlot: {
      slotId: 'slide12_main',
      hint: 'Hoàng thành Thăng Long hoặc Văn Miếu'
    },
    defaultImageLayout: 'none',
    allowedImageLayouts: ALL_EDITABLE_PRESETS,
    imageFrameSlotIds: ['slide12_main', 'slide12_f2', 'slide12_f3', 'slide12_f4']
  }
];

export const SLIDES_METADATA = SLIDES;

/**
 * CẤU HÌNH CHUYỂN CẢNH THEO TỪNG CẶP SLIDE (MỘT CHỖ DUY NHẤT, ≤ 700ms).
 * - Khi đi lùi (◀ Lùi), hệ thống tự phát ngược đúng hiệu ứng của cặp tương ứng.
 * - Các slide QR (S4, S9) và các cặp còn lại mặc định dùng 'fade-through' (300ms, chỉ mờ qua, không scale/rung).
 */
export const SLIDE_PAIR_TRANSITIONS: Record<string, SlidePairTransitionConfig> = {
  '1->2': {
    effect: 'drum-ripple',
    durationMs: 700,
    label: 'Vòng trống đồng lan tỏa'
  },
  '2->3': {
    effect: 'push-horizontal',
    durationMs: 550,
    label: 'Đẩy ngang'
  },
  '3->4': {
    effect: 'fade-through',
    durationMs: 300,
    label: 'Mờ qua (QR tĩnh)'
  },
  '5->6': {
    effect: 'open-light',
    durationMs: 650,
    label: 'Mở sáng'
  },
  '6->7': {
    effect: 'tone-morph',
    durationMs: 700,
    label: 'Morph chuyển tông xanh ngọc → chiều tà'
  },
  '7->8': {
    effect: 'merge-columns',
    durationMs: 700,
    label: 'Gộp cột'
  },
  '8->9': {
    effect: 'fade-through',
    durationMs: 300,
    label: 'Mờ qua'
  },
  '9->10': {
    effect: 'fade-through',
    durationMs: 300,
    label: 'Mờ qua'
  },
  '10->11': {
    effect: 'fade-through',
    durationMs: 300,
    label: 'Mờ qua'
  },
  '11->12': {
    effect: 'return-drum',
    durationMs: 650,
    label: 'Thu trống đồng về kết'
  }
};

export const DEFAULT_PAIR_TRANSITION: SlidePairTransitionConfig = {
  effect: 'fade-through',
  durationMs: 300,
  label: 'Mờ qua'
};

export function getSlidePairTransition(
  fromSlide: number,
  toSlide: number
): SlidePairTransitionConfig {
  if (fromSlide === toSlide) return DEFAULT_PAIR_TRANSITION;
  if (fromSlide === 4 || toSlide === 4) {
    return DEFAULT_PAIR_TRANSITION;
  }
  const minS = Math.min(fromSlide, toSlide);
  const maxS = Math.max(fromSlide, toSlide);
  if (maxS - minS === 1) {
    return SLIDE_PAIR_TRANSITIONS[`${minS}->${maxS}`] ?? DEFAULT_PAIR_TRANSITION;
  }
  return DEFAULT_PAIR_TRANSITION;
}

