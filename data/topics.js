// Hot Potato: topics with many short answers. Everybody must be able to think of ten at once.
// Add one: a new line under its theme.
const split = (s) => s.split('\n').map((w) => w.trim()).filter(Boolean);

export const TOPICS = {
  food: split(`Món có nước lèo
    Trái cây
    Các loại bánh
    Món ăn vặt vỉa hè
    Đồ uống không cồn
    Món nhậu
    Các loại rau
    Gia vị trong bếp
    Món làm từ trứng
    Món làm từ gà
    Hải sản
    Topping trà sữa
    Món ăn ngày Tết
    Món chấm nước mắm
    Món có thể ăn bằng tay
    Vị kem
    Món nướng
    Món cuốn
    Thức ăn có màu đỏ
    Thương hiệu đồ ăn nhanh, quán cà phê`),
  vietnam: split(`Tỉnh, thành phố ở Việt Nam
    Bãi biển ở Việt Nam
    Họ của người Việt
    Ca sĩ Việt Nam
    Rapper Việt Nam
    Diễn viên Việt Nam
    Bài hát của Sơn Tùng M-TP
    Phim Việt Nam
    Nhân vật truyện cổ tích Việt Nam
    Trò chơi dân gian
    Câu tục ngữ, thành ngữ có con vật
    Nhân vật lịch sử Việt Nam
    Tên đường ở thành phố lớn
    Trường đại học ở Việt Nam
    Ngân hàng ở Việt Nam
    Đặc sản mua về làm quà
    Chương trình truyền hình Việt Nam
    Thứ thường thấy ngày Tết
    Cầu thủ bóng đá Việt Nam
    Từ lóng của giới trẻ`),
  life: split(`Đồ trong phòng tắm
    Đồ trong nhà bếp
    Đồ trong túi xách
    Thứ có bánh xe
    Thứ cần sạc điện
    Đồ dùng học tập
    Thứ có màu vàng
    Thứ hình tròn
    Thứ lạnh ngắt
    Thứ có mùi hôi
    Thứ bán ở tiệm tạp hóa
    Bộ phận cơ thể
    Nghề phải mặc đồng phục
    Việc nhà
    Thứ mang theo khi đi biển
    Thứ bay được
    Thứ dưới 20 nghìn đồng
    Quần áo, phụ kiện
    Con vật dưới nước
    Con vật bốn chân
    Loài hoa
    Thứ hay bị mất
    Đồ chơi trẻ con
    Thứ làm bằng giấy`),
  world: split(`Nước ở châu Á
    Nước ở châu Âu
    Thủ đô của các nước
    Môn thể thao
    Cầu thủ bóng đá nước ngoài
    Câu lạc bộ bóng đá
    Hãng xe
    Hãng điện thoại, máy tính
    Hãng thời trang, giày dép
    Ứng dụng trên điện thoại
    Game điện thoại, máy tính
    Phim hoạt hình
    Nhân vật Doraemon, Conan, One Piece
    Siêu anh hùng
    Phim Marvel
    Nhóm nhạc, ca sĩ Hàn Quốc
    Ca sĩ nước ngoài
    Ngôn ngữ trên thế giới
    Nhạc cụ
    Từ tiếng Anh bắt đầu bằng chữ S`),
  party: split(`Lý do đi trễ
    Lý do chia tay
    Lý do từ chối uống thêm
    Lời thả thính
    Câu hay nói khi say
    Cách gọi người yêu
    Thứ không nên nói với sếp
    Thứ không nên làm trong buổi hẹn đầu
    Câu mẹ hay nói
    Câu người yêu cũ hay nói
    Điều làm bạn nổi cáu
    Tật xấu của một người trong phòng
    Điểm đẹp của người bên phải bạn
    Thứ làm bạn tốn tiền
    Việc hay làm khi thất tình
    Nơi hẹn hò
    Tiêu chuẩn chọn người yêu
    Việc làm khi trúng số
    Thứ giấu không cho ba mẹ biết
    Từ đồng nghĩa với say`),
};
