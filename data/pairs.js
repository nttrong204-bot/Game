// Two choices, no right answer. Add your own.
export const PAIRS = `
Biển | Núi
Trà sữa | Cà phê
Chó | Mèo
Dậy sớm | Thức khuya
Phở | Bún bò
Ở nhà | Ra ngoài
Nhắn tin | Gọi điện
Mùa hè | Mùa đông
Ngọt | Mặn
Phim kinh dị | Phim hài
Đi máy bay | Đi tàu hỏa
Giàu mà bận | Nghèo mà rảnh
Bay được | Tàng hình được
Về quá khứ | Tới tương lai
Lẩu | Nướng
Hát karaoke | Nghe người khác hát
Đi du lịch một mình | Đi cả nhóm
Tiết kiệm | Tiêu cho đã
Mất điện thoại | Mất ví
Không ăn cay | Không ăn ngọt
Trễ mười phút | Sớm một tiếng
Nấu ăn | Rửa bát
Xem phim ở rạp | Xem phim ở nhà
Đọc sách | Nghe podcast
Bánh mì | Xôi
Bia | Nước ngọt
Nói thẳng | Giữ trong lòng
Nhà to xa phố | Nhà nhỏ giữa phố
Nổi tiếng | Giàu có
Mưa | Nắng
Áo thun | Sơ mi
Tặng quà | Nhận quà
Sống không nhạc | Sống không phim
Xem trước kết phim | Tuyệt đối không
Pizza | Sushi
Dứa trên pizza: ngon | Dứa trên pizza: không
Ngồi ghế cửa sổ | Ngồi ghế lối đi
Lên kế hoạch kỹ | Tới đâu hay tới đó
Quên sinh nhật bạn | Bị bạn quên sinh nhật
Ăn sáng | Bỏ bữa sáng
`.trim().split('\n').map((l) => l.split('|').map((x) => x.trim()));
