// Words to draw and words to guess. Add your own, separated by commas.
const split = (s) => s.split(',').map((w) => w.trim()).filter(Boolean);

export const DRAW = split(`con mèo, con chó, con cá, con voi, con rắn, con gà, con vịt, ốc sên, con bướm, con cua, con thỏ, con nhện, con khỉ, con rùa,
  ngôi nhà, cái cây, mặt trời, mặt trăng, ngôi sao, đám mây, cầu vồng, ngọn núi, con sông, bãi biển, tia sét, người tuyết,
  xe đạp, xe máy, ô tô, máy bay, tàu hỏa, thuyền buồm, tên lửa, xe buýt, khinh khí cầu, trực thăng,
  cái ghế, cái bàn, cái giường, cái đèn, cái quạt, cái thang, cái kéo, cái búa, cái ô, cái kính, đồng hồ, chìa khóa, điện thoại, ti vi, máy ảnh, bàn chải, cái gương,
  quả chuối, quả táo, quả dứa, quả dưa hấu, quả thanh long, bánh mì, bát phở, ly bia, cốc cà phê, trà sữa, cây kem, bánh sinh nhật, quả trứng, xiên que, bánh chưng,
  cái mũ, nón lá, đôi giày, đôi dép, áo dài, quần đùi, cái váy, chiếc nhẫn, cà vạt,
  bàn tay, con mắt, cái mũi, bàn chân, bộ râu, trái tim, bộ xương,
  quả bóng, cây đàn, cái trống, con diều, bong bóng, đèn lồng, pháo hoa, hộp quà, cây thông, con ma, vương miện, người ngoài hành tinh, siêu nhân,
  câu cá, đá bóng, ngủ gật, tắm mưa, nhảy dây, leo núi, cắt tóc, đám cưới, hát karaoke, chợ nổi, tắc đường, ngã xe`);

export const GUESS = split(`bún chả, phở bò, bánh xèo, trà đá, trứng vịt lộn, mì tôm, sầu riêng, mắm tôm, bánh tráng trộn, lẩu, cơm tấm, chè, ốc luộc, bia hơi, cà phê sữa đá, nem rán, gỏi cuốn, xôi, kẹo cao su, ớt,
  công an, bác sĩ, thợ xăm, ca sĩ, đầu bếp, xe ôm, shipper, giáo viên, cầu thủ, trọng tài, người mẫu, ảo thuật gia, bà bán xôi, thầy bói, phi công, nha sĩ, bảo vệ, diễn viên hài, streamer, thợ cắt tóc,
  người yêu cũ, mẹ vợ, sếp, hàng xóm, chủ trọ, bạn thân, cô dâu, phù rể, trẻ con, ông già Noel,
  con gián, con muỗi, cá sấu, đà điểu, chuột túi, con lười, khủng long, chim cánh cụt, bạch tuộc, hươu cao cổ, cá mập, con công, con ếch, gấu trúc,
  mất ngủ, say rượu, tỏ tình, thất tình, đánh ghen, trốn việc, nợ tiền, đi đẻ, ngoáy mũi, hắt hơi, khóc, ngáy, chụp tự sướng, hát karaoke, tập gym, giảm cân, trả giá, thi trượt, quên ví, chạy bộ, đánh răng, bơi, nhảy dây, trượt chân, đi lạc,
  Tết, đám cưới, thôi nôi, kẹt xe, mưa bão, cắt điện, ngày lương về, thi đại học, tận thế, giao thừa,
  bàn thờ, mũ bảo hiểm, nồi cơm điện, quạt máy, dép tổ ong, máy giặt, thang máy, giấy vệ sinh, tủ lạnh, cái võng, điều hòa, loa kẹo kéo, tăm xỉa răng, máy sấy tóc, vali, gối ôm, sạc dự phòng, bật lửa, chiếu, bô,
  Hạ Long, Đà Lạt, Phú Quốc, Hội An, Sa Pa, hồ Gươm, chợ Bến Thành, sân bay, nghĩa địa, nhà vệ sinh, bệnh viện, sở thú, rạp phim, quán net, ngân hàng, đồn công an`);
