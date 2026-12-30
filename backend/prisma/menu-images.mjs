// Gives seeded menus their pictures (files in uploads/products). Only fills in
// menus that have none, so it is safe to run on a database with your own edits:
//   node prisma/menu-images.mjs
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';

const images = {
  'bubble-milk-tea': ['ชานมไข่มุกไต้หวัน'],
  'matcha-latte': ['มัทฉะลาเต้'],
  'chicken-nuggets': ['นักเก็ตไก่ทอด (6 ชิ้น)'],
  'egg-noodle-red-pork': ['บะหมี่หมูแดงแห้ง'],
  'fishball-noodle-clear': ['เส้นเล็กน้ำใสลูกชิ้นปลาเยาวราชพิเศษ'],
  'wide-noodle-tomyum': ['เส้นใหญ่ต้มยำ'],
  'dry-noodle-special': ['ก๋วยเตี๋ยวแห้งพิเศษ'],
  'namtok-noodle': ['วุ้นเส้นน้ำตก', 'เส้นเล็กหมูตุ๋น'],
  'mixed-gaolao': ['เกาเหลารวมมิตร'],
  yentafo: ['หมี่ขาวเย็นตาโฟ', 'เกาเหลาเย็นตาโฟ'],
  'fried-wonton': ['เกี๊ยวทอดกรอบ'],
  'boiled-fishballs': ['ลูกชิ้นลวก'],
  'boiled-wonton': ['เกี๊ยวหมูลวก'],
  'red-pork-plate': ['หมูแดงจานเล็ก'],
  'drinking-water': ['น้ำเปล่า'],
  'thai-iced-tea': ['ชาเย็น'],
  'egg-noodle-wonton': ['บะหมี่เกี๊ยวหมูสับ'],
  'gaolao-red-pork': ['เกาเหลาหมูแดง'],
  'gaolao-tomyum': ['เกาเหลาต้มยำ'],
};

export async function addMenuImages(prisma) {
  let added = 0;
  for (const [file, names] of Object.entries(images)) {
    const { count } = await prisma.product.updateMany({
      where: { name: { in: names }, imageUrl: null },
      data: { imageUrl: `/uploads/products/menu-${file}.jpg` },
    });
    added += count;
  }
  return added;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prisma = new PrismaClient();
  try {
    console.log(`Added pictures to ${await addMenuImages(prisma)} menus`);
  } finally {
    await prisma.$disconnect();
  }
}
