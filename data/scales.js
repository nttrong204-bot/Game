// Two opposite ends of a scale. Add your own.
export const SCALES = `
Lạnh | Nóng
Rẻ | Đắt
Dở | Ngon
Chán | Vui
Dễ | Khó
Vô dụng | Cực kỳ có ích
Bình thường | Kỳ quặc
Quê mùa | Sành điệu
Mềm | Cứng
Nhẹ | Nặng
Chậm | Nhanh
Yên tĩnh | Ồn ào
Không sợ | Rất đáng sợ
Hôi | Thơm
Xấu cho sức khỏe | Tốt cho sức khỏe
Ít người biết | Ai cũng biết
Món ăn vặt | Bữa chính
Việc của trẻ con | Việc của người lớn
Không cần thiết | Không thể thiếu
Tặng thì dở | Tặng là thích
Hẹn hò tệ | Hẹn hò lãng mạn
Không gây nghiện | Rất gây nghiện
Hiền | Dữ
Lỗi thời | Hợp thời
Dễ hỏng | Rất bền
Mùa đông | Mùa hè
Ở nhà | Ra đường
Việc nhàn | Việc cực
Không đáng tiền | Đáng từng đồng
Bí mật nhỏ | Bí mật động trời
Lười | Siêng
Tệ khi trời mưa | Hợp khi trời mưa
Phim dở | Phim hay
Không ai ghen tị | Ai cũng ghen tị
Khó nói với bố mẹ | Dễ nói với bố mẹ
Nhỏ xíu | Khổng lồ
Ngày thường | Ngày Tết
Buồn ngủ | Tỉnh như sáo
Ít calo | Nhiều calo
Vô hại | Nguy hiểm
Đồ cổ | Công nghệ mới
Bạn bè tha thứ được | Nghỉ chơi luôn
Không xấu hổ | Muốn độn thổ
Hên xui | Do thực lực
`.trim().split('\n').map((l) => l.split('|').map((x) => x.trim()));
