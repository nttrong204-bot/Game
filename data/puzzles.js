// Picture puzzles: pictures | answer | other accepted answers.
// Written for this app. The pictures are the phone's own emoji, so there are no image files.
// Add one: a new line in the same shape. Marks and capitals do not matter in a guess.
export const PUZZLES = `
🐟🐴 | cá ngựa
🐟🐘 | cá voi
👁️🐟 | mắt cá
👁️🐈 | mắt mèo
💧👁️ | nước mắt
💧🐟 | nước mắm
💧🥥 | nước dừa
💧👁️🐊 | nước mắt cá sấu
⭐🌊 | sao biển
⭐🧹 | sao chổi
⭐🔥 | sao hỏa
🚗🔥 | xe lửa
🏔️🔥 | núi lửa
🌧️🧊 | mưa đá
🍵🧊 | trà đá
🍵🍋 | trà chanh
🍵🍑 | trà đào
☕🥚 | cà phê trứng
☕🧂 | cà phê muối
☕🥛 | cà phê sữa
🍦🦷 | kem đánh răng
🍞🐄 | bánh bò
🍜🐄 | phở bò | bún bò, mì bò
🍚🐔 | cơm gà
🐓👣 | chân gà
🐷👂 | tai heo | tai lợn
🐄🥛 | bò sữa | sữa bò
🐄1️⃣☀️ | bò một nắng
🐝🍯 | mật ong
🐝👑 | ong chúa
🍉🐭 | dưa chuột
🦴🐉 | xương rồng
🌉🐉 | cầu rồng
🛕1️⃣ | chùa một cột
🌸👂 | hoa tai
🌸📄 | hoa giấy
🌸🕙 | hoa mười giờ
🌸🎺 | hoa loa kèn | hoa kèn
🌸☀️ | hoa hướng dương | hướng dương
⏰🏖️ | đồng hồ cát
⚽💡 | bóng đèn
⚽🧺 | bóng rổ
🦶☁️ | chân trời | chân mây
🕷️👨 | người nhện
🦇👨 | người dơi
🐺👻 | ma sói
🧠🐠 | não cá vàng
🐅📄 | hổ giấy
💰💡 | tiền điện
💰💧 | tiền nước
💰🏠 | tiền nhà
🐓🥊 | chọi gà | đá gà
🐃🥊 | chọi trâu
🐖🌳 | lợn rừng | heo rừng
🥚🥊🪨 | lấy trứng chọi đá | trứng chọi đá
🦆👂⚡ | vịt nghe sấm
💧⬇️🦆 | nước đổ đầu vịt
🎸👂🐃 | đàn gảy tai trâu
🏇👀🌸 | cưỡi ngựa xem hoa
🐐🥩🐕 | treo đầu dê bán thịt chó
🐍🐔🏠 | cõng rắn cắn gà nhà
🐝👕 | nuôi ong tay áo
1️⃣☀️2️⃣🌫️ | một nắng hai sương
3️⃣⬇️7️⃣⬆️ | ba chìm bảy nổi
🐋👄🐟 | cá lớn nuốt cá bé
🐭⬇️🍚 | chuột sa chĩnh gạo
🐘➡️🐭 | đầu voi đuôi chuột
🐃🐴👤 | đầu trâu mặt ngựa
⬆️🐘⬇️🐕 | lên voi xuống chó
🐓🍼🐥 | gà trống nuôi con
🥣🦶 | ăn cháo đá bát
🤚🐟🐟🤚 | bắt cá hai tay
🐉🐍⬆️☁️ | rồng rắn lên mây
🐸⬇️🕳️ | ếch ngồi đáy giếng
🐅➡️🌳 | thả hổ về rừng
🐈👍🐈 | mèo khen mèo dài đuôi
`.trim().split('\n').map((line) => {
  const [pictures, answer, also = ''] = line.split('|').map((s) => s.trim());
  return { pictures, answer, also: also.split(',').map((s) => s.trim()).filter(Boolean) };
});
