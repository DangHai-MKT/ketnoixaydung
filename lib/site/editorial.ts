import { siteIdentity } from './navigation';
type EditorialEntry = {
  title: string;
  description: string;
  sections: {title: string; text: string}[];
  links: {label: string; href: string}[];
};

export const editorialPages = {
  '/guides/information-quality': {
    title: 'Cách kiểm tra thông tin dự án và lựa chọn đối tác xây dựng',
    description: 'Đối chiếu chuyên môn, địa bàn, hồ sơ năng lực và thông tin dự án trước khi quyết định liên hệ hoặc hợp tác.',
    sections: [
      {title:'Chọn doanh nghiệp theo công việc thực tế',text:'Bắt đầu từ hạng mục cần làm, loại công trình và địa bàn. Đọc lĩnh vực hoạt động, khu vực nhận việc và kinh nghiệm của từng doanh nghiệp. Năm thành lập và số nhân viên là thông tin tham khảo; không tự chứng minh chất lượng hay khả năng thực hiện một gói thầu.'},
      {title:'Kiểm tra năng lực trước khi hợp tác',text:'Liên hệ doanh nghiệp để xác nhận pháp nhân, mã số thuế, người đại diện và địa chỉ. Yêu cầu hồ sơ công trình tương tự, vai trò thực hiện, thời gian, chứng chỉ còn hiệu lực khi công việc yêu cầu và đầu mối tham chiếu được phép liên hệ. Đối chiếu với nguồn chính thức hoặc đơn vị cấp chứng chỉ.'},
      {title:'Hiểu đúng hồ sơ trong danh bạ',text:'Hồ sơ có thể được nhập từ nguồn được phép sử dụng hoặc được người quản trị bổ sung. Việc xuất hiện trong danh bạ không đồng nghĩa doanh nghiệp đã được sàn xác minh toàn bộ năng lực. Ngày công bố hồ sơ không phải ngày xác minh. Thông tin chưa có căn cứ không được dùng để khẳng định chứng chỉ, đánh giá hay xếp hạng.'},
      {title:'Đối chiếu thông tin dự án',text:'Kiểm tra địa bàn công khai, giai đoạn và mốc dự kiến của phiên bản tin. Nội dung dự án do người đăng cung cấp; việc duyệt tin không phải bảo đảm tiến độ hoặc kết quả kinh doanh. Quan hệ doanh nghiệp tham gia dự án do người đăng khai báo cần được đối chiếu trước khi sử dụng.'},
      {title:'Báo thông tin cần cập nhật',text:'Nếu phát hiện địa chỉ, số liên hệ, chuyên môn hoặc thông tin dự án chưa đúng, gửi đường dẫn hồ sơ và nội dung cần sửa qua trang Liên hệ. Không gửi mật khẩu, mã xác minh hoặc tài liệu riêng tư qua nội dung công khai.'},
    ],
    links:[{label:'Tìm đối tác xây dựng',href:'/find-partners'},{label:'Xem dự án',href:'/projects'},{label:'Báo thông tin cần cập nhật',href:'/contact'}],
  },
  '/about': {
    title: `Giới thiệu ${siteIdentity.name}`,
    description: 'Sàn kết nối người mua và nhà cung cấp thông tin dự án xây dựng tại Việt Nam.',
    sections: [
      {title: 'Tìm cơ hội xây dựng', text: 'Người mua có thể tìm dự án theo danh mục, khu vực và giai đoạn, sau đó xem phần giới thiệu công khai trước khi quyết định mua quyền truy cập thông tin.'},
      {title: 'Đăng thông tin dự án', text: 'Nhà cung cấp hoàn tất xác minh hồ sơ trước khi đăng tin. Người bán tự đặt giá bằng POINT và gửi từng phiên bản tin để kiểm duyệt trước khi công bố.'},
    ],
    links: [{label: 'Khám phá dự án', href: '/projects'}, {label: 'Xem hướng dẫn', href: '/guides'}],
  },
  '/contact': {
    title: 'Liên hệ và hỗ trợ',
    description: 'Tìm đúng nơi xử lý yêu cầu về tài khoản, hồ sơ người bán và giao dịch trên sàn.',
    sections: [
      {title: 'Tài khoản và giao dịch', text: 'Đăng nhập để mở khu vực trợ giúp tài khoản. Với giao dịch đã mua, bạn có thể mở chi tiết đơn mua để xem các lựa chọn hỗ trợ áp dụng cho giao dịch đó.'},
      {title: 'Hồ sơ nhà cung cấp và tin dự án', text: 'Mở khu vực người bán để xem phản hồi xác minh hoặc ghi chú kiểm duyệt của từng phiên bản. Giữ thông tin cá nhân và tài liệu giao dịch trong khu vực tài khoản.'},
    ],
    links: [{label: 'Trợ giúp tài khoản', href: '/account/help'}, {label: 'Trợ giúp người bán', href: '/seller/help'}, {label: 'Câu hỏi thường gặp', href: '/faq'}],
  },
  '/guides': {
    title: 'Hướng dẫn sử dụng sàn',
    description: 'Chọn hướng dẫn phù hợp để tìm mua thông tin hoặc đăng tin dự án xây dựng.',
    sections: [
      {title: 'Dành cho người mua', text: 'Tìm dự án, xem giá và phần mô tả công khai, rồi mở đơn đã mua để truy cập nội dung của phiên bản tương ứng.'},
      {title: 'Dành cho nhà cung cấp', text: 'Bắt đầu với hồ sơ xác minh, sau đó tạo bản nháp, chọn giá và gửi tin đi kiểm duyệt.'},
    ],
    links: [{label: 'Hướng dẫn người mua', href: '/guides/buyer'}, {label: 'Hướng dẫn người bán', href: '/guides/seller'}],
  },
  '/guides/buyer': {
    title: 'Hướng dẫn người mua',
    description: 'Các bước tìm dự án, xem giá POINT và mở thông tin đã mua.',
    sections: [
      {title: '1. Tìm dự án phù hợp', text: 'Dùng từ khóa và bộ lọc khu vực, danh mục, giai đoạn hoặc khoảng giá. Mở tin để xem phần công khai và giá của phiên bản đang được bán.'},
      {title: '2. Xem lại trước khi mua', text: 'Đăng nhập, kiểm tra số POINT và xem thông tin xác nhận giao dịch. Kiểm tra mô tả công khai và phiên bản trước khi xác nhận.'},
      {title: '3. Mở thông tin đã mua', text: 'Vào Dự án đã mua để xem nội dung được bảo vệ của đúng phiên bản giao dịch. Khi cần hỗ trợ, mở chi tiết đơn để xem các thao tác hiện có.'},
    ],
    links: [{label: 'Tìm dự án', href: '/projects'}, {label: 'Dự án đã mua', href: '/account/purchases'}],
  },
  '/guides/seller': {
    title: 'Hướng dẫn người bán',
    description: 'Cách xác minh hồ sơ, chuẩn bị tin, đặt giá và theo dõi kiểm duyệt.',
    sections: [
      {title: '1. Xác minh hồ sơ', text: 'Mở khu vực nhà cung cấp, hoàn thiện thông tin và tải tài liệu theo yêu cầu của biểu mẫu. Theo dõi phản hồi trong hồ sơ.'},
      {title: '2. Soạn và đặt giá', text: 'Dùng mẫu tạo dự án để điền nhanh. Tách liên hệ, vị trí chính xác và tài liệu bảo vệ khỏi mô tả công khai. Bạn có thể tự nhập giá POINT hoặc tham khảo mức đề xuất khi có đủ dữ liệu.'},
      {title: '3. Gửi duyệt và theo dõi', text: 'Xem trước phần công khai rồi gửi tin. Khi sửa một tin đang công bố, phiên bản hiện hành giữ nguyên cho đến khi bản đề xuất được duyệt.'},
    ],
    links: [{label: 'Mở khu vực nhà cung cấp', href: '/become-seller'}, {label: 'Dự án của tôi', href: '/seller/projects'}],
  },
  '/faq': {
    title: 'Câu hỏi thường gặp',
    description: 'Giải đáp về nội dung dự án, giá POINT và quy trình đăng tin.',
    sections: [
      {title: 'Tôi có thể xem gì trước khi mua?', text: 'Trang chi tiết hiển thị phần mô tả công khai và giá. Nội dung bảo vệ được mở theo quyền truy cập của đơn mua tương ứng.'},
      {title: 'Ai có thể đăng tin?', text: 'Tài khoản có hồ sơ nhà cung cấp đã được xác minh mới có thể tạo và gửi tin dự án.'},
      {title: 'Giá được thay đổi như thế nào?', text: 'Người bán đặt giá bằng POINT. Giá của phiên bản đang công bố chỉ đổi khi phiên bản đề xuất được duyệt và công bố.'},
    ],
    links: [{label: 'Xem hướng dẫn sử dụng', href: '/guides'}, {label: 'Tìm hỗ trợ', href: '/contact'}],
  },
} satisfies Record<string, EditorialEntry>;

export type EditorialPath = keyof typeof editorialPages;
