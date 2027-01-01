// Picture puzzles: pictures | answer | other accepted answers.
// Written for this app. The pictures are the phone's own emoji, so there are no image files.
// Only words and sayings most Vietnamese people know at once; accept every other fair answer too.
// Add one: a new line in the same shape. Marks and capitals do not matter in a guess.
export const PUZZLES = `
🐟🐴 | cá ngựa
🐟🐘 | cá voi
👁️🐟 | mắt cá
👁️🐈 | mắt mèo
💧👁️ | nước mắt
💧🐟 | nước mắm
💧🥥 | nước dừa
💧🍊 | nước cam | cam ép
💧👁️🐊 | nước mắt cá sấu
⭐🌊 | sao biển
⭐🧹 | sao chổi
⭐🔥 | sao hỏa | hỏa tinh
🚗🔥 | xe lửa | tàu lửa
🏔️🔥 | núi lửa
🌧️🧊 | mưa đá
🍵🧊 | trà đá
🍵🍋 | trà chanh
🍵🍑 | trà đào
🍵🥛 | trà sữa
☕🥚 | cà phê trứng | cafe trứng
☕🧂 | cà phê muối | cafe muối
☕🥛 | cà phê sữa | cafe sữa, bạc xỉu
🍦🦷 | kem đánh răng
🍦🍌 | kem chuối
🍞🐄 | bánh bò | bánh mì bò
🥖🥩 | bánh mì thịt
🥖🥚 | bánh mì trứng
🍜🐄 | phở bò | bún bò, mì bò, bún bò huế
🍜🐌 | bún ốc
🍜🌶️ | mì cay | mỳ cay
🍚🐔 | cơm gà
🍚🔥 | cơm cháy
🐓👣 | chân gà
🐷👂 | tai heo | tai lợn, lỗ tai heo
🐷💰 | heo đất | lợn đất, con heo đất, ống heo
🐄🥛 | bò sữa | sữa bò
🐝🍯 | mật ong
🐝👑 | ong chúa
🍉🐭 | dưa chuột | dưa leo
🦴🐉 | xương rồng
🌉🐉 | cầu rồng
🛕1️⃣ | chùa một cột
🌸👂 | hoa tai | bông tai, khuyên tai
🌸📄 | hoa giấy | bông giấy
🌸🕙 | hoa mười giờ | bông mười giờ
🌸☀️ | hoa hướng dương | hướng dương
⏰🏖️ | đồng hồ cát
⚽💡 | bóng đèn
⚽🧺 | bóng rổ
🦶☁️ | chân trời | chân mây
✈️📄 | máy bay giấy
⛵📄 | thuyền giấy | tàu giấy, tàu thủy giấy
💻🐭 | chuột máy tính | con chuột máy tính
📖🐛 | mọt sách | con mọt sách
🏠👻 | nhà ma | ngôi nhà ma
🕷️👨 | người nhện | spider man, spiderman
🦇👨 | người dơi | batman
🦁👑 | vua sư tử | sư tử vua
❄️👸 | nữ hoàng băng giá | công chúa băng giá, nữ hoàng tuyết
🐭👨‍🍳 | chú chuột đầu bếp | chuột đầu bếp
🐺👻 | ma sói | người sói
🐢🐇 | rùa và thỏ | thỏ và rùa, rùa thỏ, thỏ rùa
🧠🐠 | não cá vàng | não cá
💰💡 | tiền điện
💰💧 | tiền nước
💰🏠 | tiền nhà | tiền thuê nhà
🐓🥊 | đá gà | chọi gà
🐃🥊 | chọi trâu | đá trâu
🐖🌳 | heo rừng | lợn rừng
🥚🥊🪨 | lấy trứng chọi đá | trứng chọi đá
🦆👂⚡ | vịt nghe sấm | như vịt nghe sấm
💧⬇️🦆 | nước đổ đầu vịt
💧➡️🪨 | nước chảy đá mòn
🎸👂🐃 | đàn gảy tai trâu | đàn gẩy tai trâu
🏇👀🌸 | cưỡi ngựa xem hoa
🐐🥩🐕 | treo đầu dê bán thịt chó
🐍🐔🏠 | cõng rắn cắn gà nhà | rước rắn cắn gà nhà
🐝👕 | nuôi ong tay áo
🍯💀🪰 | mật ngọt chết ruồi
🐔🥚🥇 | gà đẻ trứng vàng | con gà đẻ trứng vàng
🐈🏃🐭 | mèo đuổi chuột | mèo vờn chuột, mèo bắt chuột, mèo rượt chuột
1️⃣☀️2️⃣🌫️ | một nắng hai sương
3️⃣⬇️7️⃣⬆️ | ba chìm bảy nổi | bảy nổi ba chìm
🐋👄🐟 | cá lớn nuốt cá bé
🐭⬇️🍚 | chuột sa chĩnh gạo | chuột sa hũ gạo
🐘➡️🐭 | đầu voi đuôi chuột
🐃🐴👤 | đầu trâu mặt ngựa
⬆️🐘⬇️🐕 | lên voi xuống chó
🐓🍼🐥 | gà trống nuôi con
🥣🦶 | ăn cháo đá bát
🤚🐟🐟🤚 | bắt cá hai tay
🐉🐍⬆️☁️ | rồng rắn lên mây
🐸⬇️🕳️ | ếch ngồi đáy giếng | ếch đáy giếng
🐅➡️🌳 | thả hổ về rừng | hổ về rừng
🐈👍🐈 | mèo khen mèo dài đuôi
`.trim().split('\n').map((line) => {
  const [pictures, answer, also = ''] = line.split('|').map((s) => s.trim());
  return { pictures, answer, also: also.split(',').map((s) => s.trim()).filter(Boolean) };
});
