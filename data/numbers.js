// question | answer | unit. Whole numbers that do not change from year to year.
export const NUMBERS = `
Đỉnh Everest cao bao nhiêu mét? | 8849 | mét
Tháp Eiffel cao bao nhiêu mét, tính cả ăng ten? | 330 | mét
Landmark 81 cao bao nhiêu mét? | 461 | mét
Tòa Bitexco ở TP.HCM có bao nhiêu tầng nổi? | 68 | tầng
Cầu Rồng ở Đà Nẵng dài bao nhiêu mét? | 666 | mét
Đàn piano tiêu chuẩn có bao nhiêu phím? | 88 | phím
Người trưởng thành có bao nhiêu xương? | 206 | xương
Người lớn có đủ răng khôn thì có bao nhiêu răng? | 32 | răng
Liên Hợp Quốc có bao nhiêu nước thành viên? | 193 | nước
Việt Nam có bao nhiêu dân tộc? | 54 | dân tộc
Bảng chữ cái tiếng Việt có bao nhiêu chữ? | 29 | chữ
Truyện Kiều có bao nhiêu câu thơ? | 3254 | câu
Đường bờ biển Việt Nam dài khoảng bao nhiêu km? | 3260 | km
Bàn cờ vua có bao nhiêu ô? | 64 | ô
Bàn cờ tướng có bao nhiêu quân lúc bắt đầu? | 32 | quân
Một ngày có bao nhiêu phút? | 1440 | phút
Một tuần có bao nhiêu giờ? | 168 | giờ
Một ngày có bao nhiêu giây? | 86400 | giây
Chạy marathon là bao nhiêu mét? | 42195 | mét
Rổ bóng rổ cao bao nhiêu cm? | 305 | cm
Khung thành bóng đá rộng bao nhiêu cm? | 732 | cm
World Cup 2022 có tổng cộng bao nhiêu bàn thắng, không tính luân lưu? | 172 | bàn
Mặt Trăng cách Trái Đất trung bình bao nhiêu km? | 384400 | km
Chu vi Trái Đất ở xích đạo là bao nhiêu km? | 40075 | km
Một năm trên Sao Hỏa dài bao nhiêu ngày Trái Đất? | 687 | ngày
Nước sôi ở bao nhiêu độ F? | 212 | độ F
Bộ domino tiêu chuẩn có bao nhiêu quân? | 28 | quân
Tổng các mặt của một con xúc xắc là bao nhiêu? | 21 | chấm
Cuộc chiến tranh Trăm Năm kéo dài bao nhiêu năm? | 116 | năm
Tàu Titanic chìm năm nào? | 1912 | 
Con người lần đầu đặt chân lên Mặt Trăng năm nào? | 1969 | 
Vua Lý Thái Tổ dời đô về Thăng Long năm nào? | 1010 | 
Tháp Eiffel khánh thành năm nào? | 1889 | 
Facebook ra đời năm nào? | 2004 | 
Chiếc iPhone đầu tiên ra mắt năm nào? | 2007 | 
YouTube ra đời năm nào? | 2005 | 
Bức tường Berlin sụp đổ năm nào? | 1989 | 
`.trim().split('\n').map((l) => { const [ask, answer, unit] = l.split('|').map((x) => x.trim()); return { ask, answer: +answer, unit }; });
