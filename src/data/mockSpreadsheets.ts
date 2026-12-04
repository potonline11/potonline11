export interface MockSpreadsheet {
  id: string;
  name: string;
  modifiedTime: string;
  sheets: {
    [sheetTitle: string]: string[][];
  };
}

const IMG_SOFTWARE = '/src/assets/images/hub_software_opensource_1796311368491.jpg';
const IMG_TRADING = '/src/assets/images/hub_trading_gold_1796311368436.jpg';
const IMG_ENTERTAINMENT = '/src/assets/images/hub_entertainment_media_1796311367720.jpg';

export const mockSpreadsheets: MockSpreadsheet[] = [
  {
    id: 'hubfree-products-database',
    name: 'All-in-One Hub Database (Main Feed)',
    modifiedTime: '2026-12-03T12:00:00Z',
    sheets: {
      'All Products': [
        ['Title', 'Category', 'Description', 'Views', 'Downloads', 'FileSize', 'ImageUrl', 'DownloadUrl', 'Rating'],
        [
          'XAUUSD Risk & Session Helper EA (MT4/MT5 Open Source)',
          'เครื่องมือ & บอทเทรด',
          'เครื่องมือช่วยคำนวณความเสี่ยงอัตโนมัติและแจ้งเตือนช่วงตลาดเปิด-ปิด (London/New York) สำหรับคู่ทองคำ XAUUSD พร้อมซอร์สโค้ด MQL ที่ตรวจสอบได้',
          '14285',
          '9812',
          '1.4 MB',
          IMG_TRADING,
          'https://www.mql5.com/en/code',
          '4.9'
        ],
        [
          'Smart Money Structure Indicator (MT4/MT5 Freeware)',
          'เครื่องมือ & บอทเทรด',
          'อินดิเคเตอร์ช่วยตีกรอบแนวรับ-แนวต้าน โซน Order Block และโครงสร้างราคา (BOS/CHoCH) อัตโนมัติสำหรับศึกษาและทดสอบกลยุทธ์บนบัญชีเดโม',
          '21300',
          '16200',
          '1.8 MB',
          IMG_TRADING,
          'https://www.mql5.com/en/code/mt5/indicators',
          '4.9'
        ],
        [
          'Trailing Stop & Breakeven Manager Bot (MT5)',
          'เครื่องมือ & บอทเทรด',
          'ยูทิลิตี้บอทช่วยเลื่อนจุดตัดขาดทุน (Stop Loss) มายังจุดคุ้มทุนอัตโนมัติเมื่อราคาวิ่งตามแผน ช่วยรักษาวินัยการบริหารความเสี่ยง',
          '13400',
          '8900',
          '820 KB',
          IMG_TRADING,
          'https://www.mql5.com/en/code/mt5/experts',
          '4.8'
        ],
        [
          'Auto Fibonacci & Key Levels Script (MT4)',
          'เครื่องมือ & บอทเทรด',
          'สคริปต์ลากเส้นฟีโบนัชชีตามโครงสร้าง High/Low อัตโนมัติ พร้อมแจ้งเตือนเมื่อราคาเข้าใกล้ระดับ Golden Ratio 61.8%',
          '9800',
          '6500',
          '640 KB',
          IMG_TRADING,
          'https://www.mql5.com/en/code/mt4/indicators',
          '4.7'
        ],
        [
          'TradingView Web Chart & Screener Portal',
          'เครื่องมือ & บอทเทรด',
          'ลิงก์ทางลัดเข้าสู่กราฟวิเคราะห์ทางเทคนิคและเครื่องมือคัดกรองตลาด Forex, ทองคำ และดัชนีทั่วโลกแบบเรียลไทม์',
          '17800',
          '12900',
          'Web App',
          IMG_TRADING,
          'https://www.tradingview.com/chart/',
          '4.9'
        ],
        [
          'Gold News Volatility Filter EA v2.0 (Coming Soon)',
          'เครื่องมือ & บอทเทรด',
          'ระบบหยุดการเปิดออเดอร์อัตโนมัติก่อนข่าวเศรษฐกิจสำคัญ (CPI / NFP / FOMC) กำลังอยู่ในขั้นตอนทดสอบความเสถียรขั้นสุดท้าย',
          '5490',
          '1210',
          '1.2 MB',
          IMG_TRADING,
          '',
          '4.6'
        ],
        [
          'Visual Studio Code (Official Open Source Editor)',
          'คลังซอฟต์แวร์',
          'โปรแกรมแก้ไขโค้ด Open Source ยอดนิยมจาก Microsoft รองรับภาษาโปรแกรมมิ่งครบครัน ส่วนเสริมมากมาย ใช้งานฟรีสำหรับ Windows, macOS และ Linux',
          '24510',
          '18920',
          '98 MB',
          IMG_SOFTWARE,
          'https://code.visualstudio.com/download',
          '4.9'
        ],
        [
          'OBS Studio (Open Source Screen Recorder & Streaming)',
          'คลังซอฟต์แวร์',
          'ซอฟต์แวร์บันทึกหน้าจอและสตรีมสดระดับมืออาชีพแบบ Open Source ไม่มีลายน้ำ รองรับระบบตัดเสียงรบกวนและจัดฉากได้อย่างอิสระ',
          '18900',
          '13400',
          '128 MB',
          IMG_SOFTWARE,
          'https://obsproject.com/download',
          '4.9'
        ],
        [
          'LibreOffice Suite (Free & Open Source Office)',
          'คลังซอฟต์แวร์',
          'ชุดโปรแกรมสำนักงานฟรีและโอเพนซอร์สครบชุด (Writer, Calc, Impress) รองรับไฟล์เอกสารมาตรฐานและภาษาไทยเต็มรูปแบบ',
          '19300',
          '12050',
          '340 MB',
          IMG_SOFTWARE,
          'https://www.libreoffice.org/download/download-libreoffice/',
          '4.8'
        ],
        [
          '7-Zip File Archiver (Open Source Utility)',
          'คลังซอฟต์แวร์',
          'โปรแกรมบีบอัดและแตกไฟล์ขนาดเล็กที่รวดเร็วและปลอดภัย ใช้งานฟรีไม่มีโฆษณา รองรับไฟล์ .7z, .zip, .rar และ .tar',
          '16020',
          '11530',
          '1.6 MB',
          IMG_SOFTWARE,
          'https://www.7-zip.org/',
          '4.8'
        ],
        [
          'VLC Media Player (Open Source Video & Audio)',
          'คลังซอฟต์แวร์',
          'โปรแกรมเล่นวิดีโอและไฟล์เสียงแบบ Open Source จาก VideoLAN รองรับไฟล์สื่อเกือบทุกนามสกุลโดยไม่ต้องติดตั้ง Codec เพิ่มเติม',
          '28400',
          '22100',
          '42 MB',
          IMG_SOFTWARE,
          'https://www.videolan.org/vlc/',
          '4.9'
        ],
        [
          'GIMP Image Editor (GNU Open Source Graphics)',
          'คลังซอฟต์แวร์',
          'ซอฟต์แวร์ตกแต่งภาพและงานกราฟิกแบบ Open Source ครบเครื่องสำหรับแต่งรูปภาพ ออกแบบแบนเนอร์ และปรับสีภาพระดับมืออาชีพ',
          '14200',
          '9800',
          '295 MB',
          IMG_SOFTWARE,
          'https://www.gimp.org/downloads/',
          '4.7'
        ],
        [
          'Blender 3D Creation Suite (Open Source)',
          'คลังซอฟต์แวร์',
          'โปรแกรมสร้างโมเดล 3 มิติ แอนิเมชัน และตัดต่อวิดีโอระดับสตูดิโอแบบ Open Source ใช้งานได้ฟรีทั้งงานส่วนตัวและเชิงพาณิชย์',
          '22400',
          '15900',
          '310 MB',
          IMG_SOFTWARE,
          'https://www.blender.org/download/',
          '5.0'
        ],
        [
          'Audacity Audio Editor (Freeware & Open Source)',
          'คลังซอฟต์แวร์',
          'เครื่องมือบันทึกและตัดต่อไฟล์เสียงสำหรับงานพอดแคสต์และวิดีโอ พร้อมฟิลเตอร์ลดเสียงรบกวนและปรับแต่งคุณภาพเสียงใช้งานง่าย',
          '11800',
          '8400',
          '35 MB',
          IMG_SOFTWARE,
          'https://www.audacityteam.org/download/',
          '4.8'
        ],
        [
          'Personal Finance & Trade Journal Sheet (Template)',
          'คลังซอฟต์แวร์',
          'เทมเพลตบันทึกการเทรดและการบริหารจัดการงบประมาณส่วนบุคคลบนระบบคลาวด์ กำลังเตรียมเปิดให้ดาวน์โหลดเวอร์ชันอัปเดตเร็วๆ นี้',
          '7600',
          '3200',
          'Template',
          IMG_SOFTWARE,
          '',
          '4.7'
        ],
        [
          'Charge — Blender Studio Open Movie (4K Short Film)',
          'ศูนย์รวมความบันเทิง',
          'ภาพยนตร์สั้นแอนิเมชัน 3 มิติ Open Movie จาก Blender Studio เผยแพร่ภายใต้สัญญาอนุญาต Creative Commons รับชมฟรีความคมชัดสูง',
          '38500',
          '28400',
          'YouTube 4K',
          IMG_ENTERTAINMENT,
          'https://www.youtube.com/watch?v=UXqq0ZvbOnk',
          '4.9'
        ],
        [
          'Sprite Fright — Blender Open Movie (Animation)',
          'ศูนย์รวมความบันเทิง',
          'ภาพยนตร์สั้นแนวคอมเมดี้-แฟนตาซี Open Movie คุณภาพระดับโรงภาพยนตร์จากชุมชนนักสร้างสรรค์ Blender Studio',
          '31500',
          '22100',
          'YouTube HD',
          IMG_ENTERTAINMENT,
          'https://www.youtube.com/watch?v=_cMxraX_5RE',
          '4.8'
        ],
        [
          'Tears of Steel — Sci-Fi Open Short Film (Blender)',
          'ศูนย์รวมความบันเทิง',
          'หนังสั้นไซไฟผสมผสานงานวิชวลเอฟเฟกต์ VFX แบบเปิดเผยซอร์ส รับชมได้ฟรีอย่างถูกลิขสิทธิ์เพื่อความบันเทิงและการเรียนรู้',
          '26500',
          '18900',
          'YouTube 4K',
          IMG_ENTERTAINMENT,
          'https://www.youtube.com/watch?v=R6MlUcmOul8',
          '4.8'
        ],
        [
          'NASA 4K Earth From Space — Relaxing Documentary',
          'ศูนย์รวมความบันเทิง',
          'รวมภาพถ่ายโลกจากสถานีอวกาศนานาชาติ (ISS) ความละเอียดสูงพร้อมดนตรีบรรเลงผ่อนคลาย เหมาะเปิดรับชมพักสายตาหรือทำงาน',
          '42100',
          '31500',
          'YouTube 4K',
          IMG_ENTERTAINMENT,
          'https://www.youtube.com/watch?v=86YLFOog4GM',
          '5.0'
        ],
        [
          'Lofi Focus & Coding Radio — Live Stream Music',
          'ศูนย์รวมความบันเทิง',
          'สถานีเพลง Lo-fi Chill Beats 24 ชั่วโมงสำหรับเปิดฟังระหว่างเทรด ศึกษาหาความรู้ หรือเขียนโปรแกรมเพื่อเพิ่มสมาธิ',
          '34100',
          '23800',
          'Live Audio',
          IMG_ENTERTAINMENT,
          'https://www.youtube.com/watch?v=jfKfPfyJRdk',
          '4.9'
        ],
        [
          'Spring — Animated Fantasy Short Film (Open Cinema)',
          'ศูนย์รวมความบันเทิง',
          'แอนิเมชันสั้นถ่ายทอดเรื่องราวการเดินทางของเด็กเลี้ยงแกะท่ามกลางหุบเขาและวิญญาณแห่งฤดูกาล งานภาพและดนตรีประกอบประณีต',
          '29800',
          '21400',
          'YouTube 4K',
          IMG_ENTERTAINMENT,
          'https://www.youtube.com/watch?v=WhWc3b3KhnY',
          '4.9'
        ]
      ],
      'Donation Logs': [
        ['Name', 'Amount', 'Date', 'Message'],
        ['คุณสมศักดิ์', '200 บาท', '2026-12-02', 'ขอบคุณสำหรับเครื่องมือคำนวณ Lot และอินดิเคเตอร์ฟรีครับ'],
        ['คุณอัมพร', '100 บาท', '2026-12-01', 'สนับสนุนค่าเช่าเซิร์ฟเวอร์และคลังซอฟต์แวร์ Open Source ดีๆ ครับ'],
        ['คุณสุรีย์', '50 บาท', '2026-11-30', 'เว็บใช้งานง่าย สะอาดตา แวะมาสนับสนุนกาแฟให้ผู้พัฒนาครับ']
      ]
    }
  }
];
