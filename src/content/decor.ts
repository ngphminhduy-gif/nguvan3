export type DecorKind = 'mask' | 'color';

export interface DecorAssetEntry {
  id: string;
  src: string;
  kind: DecorKind;
  width: number;
  height: number;
  label: string;
  credit: string;
}

/**
 * Danh sách file PNG nền trong suốt trong public/assets/aistudio/.
 * - kind: 'mask' -> ảnh nét đen, tô màu linh hoạt bằng CSS mask-image + background-color
 * - kind: 'color' -> ảnh màu có sẵn nền trong suốt, hiển thị trực tiếp bằng <img>
 */
export const DECOR_FILES = {
  trongDongVang: {
    id: 'trongDongVang',
    src: '/assets/aistudio/trong-dong-vang_565a855a.png',
    kind: 'color',
    width: 1400,
    height: 1400,
    label: 'Trống đồng Đông Sơn vàng',
    credit: 'trống đồng Đông Sơn'
  },
  trongDongDen: {
    id: 'trongDongDen',
    src: '/assets/aistudio/trong-dong-den_88c6423a.png',
    kind: 'mask',
    width: 1200,
    height: 1200,
    label: 'Trống đồng Đông Sơn nét đen',
    credit: 'trống đồng Đông Sơn'
  },
  rongDo: {
    id: 'rongDo',
    src: '/assets/aistudio/rong-do_83ed72d6.png',
    kind: 'color',
    width: 502,
    height: 260,
    label: 'Rồng đỏ',
    credit: 'KenhLike'
  },
  rongNgheThuat: {
    id: 'rongNgheThuat',
    src: '/assets/aistudio/rong-nghe-thuat_0fa0516c.png',
    kind: 'color',
    width: 401,
    height: 175,
    label: 'Rồng nghệ thuật',
    credit: 'KenhLike'
  },
  mayCuon1: {
    id: 'mayCuon1',
    src: '/assets/aistudio/may-cuon-1_43ace2a5.png',
    kind: 'color',
    width: 171,
    height: 161,
    label: 'Mây cuộn 1',
    credit: 'KenhLike'
  },
  mayCuon2: {
    id: 'mayCuon2',
    src: '/assets/aistudio/may-cuon-2_074cd59d.png',
    kind: 'color',
    width: 161,
    height: 107,
    label: 'Mây cuộn 2',
    credit: 'KenhLike'
  },
  hoaSenXanh: {
    id: 'hoaSenXanh',
    src: '/assets/aistudio/hoa-sen-xanh_4c407814.png',
    kind: 'color',
    width: 160,
    height: 153,
    label: 'Hoa sen xanh',
    credit: 'KenhLike'
  },
  hoaSenDo: {
    id: 'hoaSenDo',
    src: '/assets/aistudio/hoa-sen-do_93c66275.png',
    kind: 'color',
    width: 140,
    height: 124,
    label: 'Hoa sen đỏ',
    credit: 'KenhLike'
  },
  hoaSenTim: {
    id: 'hoaSenTim',
    src: '/assets/aistudio/hoa-sen-tim_eb0ea5ab.png',
    kind: 'color',
    width: 141,
    height: 112,
    label: 'Hoa sen tím',
    credit: 'KenhLike'
  },
  hoaTron: {
    id: 'hoaTron',
    src: '/assets/aistudio/hoa-tron_93556c81.png',
    kind: 'color',
    width: 154,
    height: 152,
    label: 'Hoa tròn cổ',
    credit: 'KenhLike'
  },
  hoaKhungVuong: {
    id: 'hoaKhungVuong',
    src: '/assets/aistudio/hoa-khung-vuong_2e892218.png',
    kind: 'color',
    width: 177,
    height: 165,
    label: 'Hoa khung vuông',
    credit: 'KenhLike'
  },
  canhHoa: {
    id: 'canhHoa',
    src: '/assets/aistudio/canh-hoa_b6e5853f.png',
    kind: 'color',
    width: 200,
    height: 116,
    label: 'Cành hoa',
    credit: 'KenhLike'
  },
  daiHoaVan1: {
    id: 'daiHoaVan1',
    src: '/assets/aistudio/dai-hoa-van-1_35fdc273.png',
    kind: 'color',
    width: 204,
    height: 69,
    label: 'Dải hoa văn 1',
    credit: 'KenhLike'
  },
  daiHoaVan2: {
    id: 'daiHoaVan2',
    src: '/assets/aistudio/dai-hoa-van-2_7c9e0a49.png',
    kind: 'color',
    width: 208,
    height: 74,
    label: 'Dải hoa văn 2',
    credit: 'KenhLike'
  },
  mau2CumGiua: {
    id: 'mau2CumGiua',
    src: '/assets/aistudio/mau2-cum-giua_93cffada.png',
    kind: 'color',
    width: 1300,
    height: 483,
    label: 'Cụm hoa văn giữa',
    credit: 'Pngtree'
  },
  mau2CumTren: {
    id: 'mau2CumTren',
    src: '/assets/aistudio/mau2-cum-tren_0142eca7.png',
    kind: 'color',
    width: 1300,
    height: 598,
    label: 'Cụm hoa văn trên',
    credit: 'Pngtree'
  },
  mau2DaiDuoi: {
    id: 'mau2DaiDuoi',
    src: '/assets/aistudio/mau2-dai-duoi_02695425.png',
    kind: 'color',
    width: 1300,
    height: 308,
    label: 'Dải hoa văn dưới',
    credit: 'Pngtree'
  },
  dongSon1: {
    id: 'dongSon1',
    src: '/assets/aistudio/dong-son-1_8dcc2d78.png',
    kind: 'mask',
    width: 546,
    height: 171,
    label: 'Hoa văn Đông Sơn 1',
    credit: 'twinkl.com.vn'
  },
  dongSon2: {
    id: 'dongSon2',
    src: '/assets/aistudio/dong-son-2_0bdf8ac6.png',
    kind: 'mask',
    width: 546,
    height: 150,
    label: 'Hoa văn Đông Sơn 2',
    credit: 'twinkl.com.vn'
  },
  dongSon3: {
    id: 'dongSon3',
    src: '/assets/aistudio/dong-son-3_e3abb816.png',
    kind: 'mask',
    width: 546,
    height: 168,
    label: 'Hoa văn Đông Sơn 3',
    credit: 'twinkl.com.vn'
  },
  dongSon4: {
    id: 'dongSon4',
    src: '/assets/aistudio/dong-son-4_66957b15.png',
    kind: 'mask',
    width: 546,
    height: 159,
    label: 'Hoa văn Đông Sơn 4',
    credit: 'twinkl.com.vn'
  },
  dongSon5: {
    id: 'dongSon5',
    src: '/assets/aistudio/dong-son-5_3d163218.png',
    kind: 'mask',
    width: 546,
    height: 144,
    label: 'Hoa văn Đông Sơn 5',
    credit: 'twinkl.com.vn'
  },
  dongSon6: {
    id: 'dongSon6',
    src: '/assets/aistudio/dong-son-6_e821e6bc.png',
    kind: 'mask',
    width: 546,
    height: 159,
    label: 'Hoa văn Đông Sơn 6',
    credit: 'twinkl.com.vn'
  },
  dongSon7: {
    id: 'dongSon7',
    src: '/assets/aistudio/dong-son-7_ff850bd2.png',
    kind: 'mask',
    width: 546,
    height: 156,
    label: 'Hoa văn Đông Sơn 7',
    credit: 'twinkl.com.vn'
  },
  dongSon8: {
    id: 'dongSon8',
    src: '/assets/aistudio/dong-son-8_56621fff.png',
    kind: 'mask',
    width: 546,
    height: 159,
    label: 'Hoa văn Đông Sơn 8',
    credit: 'twinkl.com.vn'
  },
  dongSon9: {
    id: 'dongSon9',
    src: '/assets/aistudio/dong-son-9_b1708ed8.png',
    kind: 'mask',
    width: 546,
    height: 171,
    label: 'Hoa văn Đông Sơn 9',
    credit: 'twinkl.com.vn'
  },
  phungNguyen3: {
    id: 'phungNguyen3',
    src: '/assets/aistudio/phung-nguyen-3_388d040b.png',
    kind: 'mask',
    width: 582,
    height: 189,
    label: 'Hoa văn Phùng Nguyên 3',
    credit: 'twinkl.com.vn'
  },
  phungNguyen4: {
    id: 'phungNguyen4',
    src: '/assets/aistudio/phung-nguyen-4_e8b1cc03.png',
    kind: 'mask',
    width: 582,
    height: 171,
    label: 'Hoa văn Phùng Nguyên 4',
    credit: 'twinkl.com.vn'
  },
  phungNguyen6: {
    id: 'phungNguyen6',
    src: '/assets/aistudio/phung-nguyen-6_b8d8aa88.png',
    kind: 'mask',
    width: 582,
    height: 156,
    label: 'Hoa văn Phùng Nguyên 6',
    credit: 'twinkl.com.vn'
  },
  hinhChua: {
    id: 'hinhChua',
    src: '/assets/aistudio/hinh-chua_6d3b3842.png',
    kind: 'mask',
    width: 256,
    height: 320,
    label: 'Hình chùa',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhToCom: {
    id: 'hinhToCom',
    src: '/assets/aistudio/hinh-to-com_65732946.png',
    kind: 'mask',
    width: 256,
    height: 234,
    label: 'Hình tô cơm',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhLongDen: {
    id: 'hinhLongDen',
    src: '/assets/aistudio/hinh-long-den_04d1e4db.png',
    kind: 'mask',
    width: 164,
    height: 290,
    label: 'Hình lồng đèn',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhDenLong: {
    id: 'hinhDenLong',
    src: '/assets/aistudio/hinh-den-long_6816125d.png',
    kind: 'mask',
    width: 152,
    height: 270,
    label: 'Hình đèn lồng',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhLan: {
    id: 'hinhLan',
    src: '/assets/aistudio/hinh-lan_1188028b.png',
    kind: 'mask',
    width: 494,
    height: 620,
    label: 'Hình lân',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhTre: {
    id: 'hinhTre',
    src: '/assets/aistudio/hinh-tre_cd8a5314.png',
    kind: 'mask',
    width: 160,
    height: 490,
    label: 'Hình khóm tre',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhHoaSen: {
    id: 'hinhHoaSen',
    src: '/assets/aistudio/hinh-hoa-sen_38b57a9e.png',
    kind: 'mask',
    width: 232,
    height: 158,
    label: 'Hình hoa sen',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhDua: {
    id: 'hinhDua',
    src: '/assets/aistudio/hinh-dua_df5a6224.png',
    kind: 'mask',
    width: 372,
    height: 294,
    label: 'Hình quả dừa',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhMonAn: {
    id: 'hinhMonAn',
    src: '/assets/aistudio/hinh-mon-an_23d22836.png',
    kind: 'mask',
    width: 420,
    height: 300,
    label: 'Hình món ăn',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhNguoiGanh: {
    id: 'hinhNguoiGanh',
    src: '/assets/aistudio/hinh-nguoi-ganh_4fc6df3a.png',
    kind: 'mask',
    width: 392,
    height: 488,
    label: 'Hình người gánh hàng',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhQuat: {
    id: 'hinhQuat',
    src: '/assets/aistudio/hinh-quat_72f53f74.png',
    kind: 'mask',
    width: 380,
    height: 394,
    label: 'Hình quạt nan',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhRongNho: {
    id: 'hinhRongNho',
    src: '/assets/aistudio/hinh-rong-nho_e5a0bdc0.png',
    kind: 'mask',
    width: 736,
    height: 208,
    label: 'Hình rồng nhỏ',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhThap: {
    id: 'hinhThap',
    src: '/assets/aistudio/hinh-thap_9be86903.png',
    kind: 'mask',
    width: 286,
    height: 504,
    label: 'Hình tháp cổ',
    credit: 'doodle văn hóa Việt Nam'
  },
  hinhXichLo: {
    id: 'hinhXichLo',
    src: '/assets/aistudio/hinh-xich-lo_6ec0f0cb.png',
    kind: 'mask',
    width: 662,
    height: 530,
    label: 'Hình xích lô',
    credit: 'doodle văn hóa Việt Nam'
  }
} as const satisfies Record<string, DecorAssetEntry>;

export type DecorAssetId = keyof typeof DECOR_FILES;

export function getDecorUrlsForSlide(slideNumber: number): string[] {
  switch (slideNumber) {
    case 1:
      return [
        DECOR_FILES.trongDongVang.src,
        DECOR_FILES.rongDo.src,
        DECOR_FILES.dongSon2.src
      ];
    case 2:
      return [
        DECOR_FILES.trongDongVang.src,
        DECOR_FILES.hinhChua.src,
        DECOR_FILES.hinhToCom.src,
        DECOR_FILES.hinhLongDen.src,
        DECOR_FILES.hinhLan.src,
        DECOR_FILES.hinhTre.src
      ];
    case 3:
      return [DECOR_FILES.dongSon2.src, DECOR_FILES.dongSon6.src];
    case 4:
      return [DECOR_FILES.trongDongVang.src];
    case 5:
      return [DECOR_FILES.dongSon4.src];
    case 6:
      return [
        DECOR_FILES.hoaSenXanh.src,
        DECOR_FILES.mau2CumGiua.src,
        DECOR_FILES.daiHoaVan1.src
      ];
    case 7:
      return [DECOR_FILES.rongDo.src, DECOR_FILES.mayCuon1.src];
    case 8:
      return [DECOR_FILES.mau2DaiDuoi.src, DECOR_FILES.daiHoaVan2.src];
    case 9:
      return [DECOR_FILES.dongSon2.src, DECOR_FILES.hinhHoaSen.src];
    case 10:
      return [DECOR_FILES.mau2DaiDuoi.src];
    case 11:
      return [DECOR_FILES.dongSon4.src];
    case 12:
      return [DECOR_FILES.trongDongVang.src, DECOR_FILES.mau2DaiDuoi.src];
    default:
      return [];
  }
}

export const DECOR_ATTRIBUTION_CREDITS: string[] = [
  'KenhLike',
  'Pngtree',
  'twinkl.com.vn',
  'trống đồng Đông Sơn'
];
