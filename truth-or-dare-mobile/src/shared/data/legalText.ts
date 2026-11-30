// Synced from truth-or-dare-for-couples/src/data/legalText.ts by scripts/sync-shared.mjs.
// Do not edit here: change the web file, then run `npm run sync:shared`.
/**
 * Privacy policy and terms, shared by the web (LegalModal, /rieng-tu,
 * /dieu-khoan) and the app. Plain data so both render it their own way.
 *
 * Written from what the code does on 30/11/2026 and read by the owner the same day; not legal advice.
 * A legal check is still advised before payments (Luật Bảo vệ dữ liệu cá nhân 2025,
 * Nghị định 356/2025). LEGAL_DRAFT true shows the "Bản nháp" line again.
 */

export const LEGAL_DRAFT = false;
/** Filled in by the owner; never a personal address taken from elsewhere. */
export const LEGAL_CONTACT = 'khanhnhim21102004@gmail.com';
export const LEGAL_UPDATED = '30/11/2026';

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument {
  id: 'privacy' | 'terms';
  title: string;
  /** Shareable address on the web. */
  path: '/rieng-tu' | '/dieu-khoan';
  intro: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY: LegalDocument = {
  id: 'privacy',
  title: 'Quyền riêng tư',
  path: '/rieng-tu',
  intro: 'Trò chơi chỉ giữ những gì cần để hai bạn chơi, đồng bộ giữa các máy và bảo vệ tài khoản. Trang này nói rõ đó là gì, giữ bao lâu và cách xóa.',
  sections: [
    {
      heading: 'Lưu trên máy của bạn',
      paragraphs: ['Những thứ sau chỉ nằm trong trình duyệt hoặc ứng dụng trên máy đang dùng, không gửi lên máy chủ:'],
      bullets: [
        'Cài đặt ván chơi: tên và hình đại diện hai bạn chọn, trang phục, độ dài ván.',
        'Ván đang chơi dở, để chơi tiếp.',
        'Nhật ký các ván và ghi chú của hai bạn.',
        'Lá yêu thích, lá đánh dấu "không hợp", và lá đã mở khi chơi không cần tài khoản.',
      ],
    },
    {
      heading: 'Lưu trên máy chủ khi có tài khoản',
      bullets: [
        'Tên tài khoản và mã băm của mã PIN. Không ai đọc được mã PIN gốc, kể cả người quản lý.',
        'Thời điểm tạo tài khoản, lần đăng nhập gần nhất và số lần đăng nhập.',
        'Danh sách lá đã mở, để giữ lại trên mọi máy.',
        'Bộ bài riêng: lá hai bạn tự viết, lá đã ẩn, và ảnh tải lên cho các lá đó.',
        'Mỗi thiết bị đang đăng nhập: loại máy ở mức chung (ví dụ "iPhone · Safari"), lúc đăng nhập và lần dùng gần nhất.',
      ],
    },
    {
      heading: 'Cookie và bảo vệ đăng nhập',
      bullets: [
        'Một mã thiết bị ngẫu nhiên, để đếm số lần nhập sai mã PIN trên từng máy và giới hạn số tài khoản tạo mới.',
        'Một mã đăng nhập ngẫu nhiên khi hai bạn đăng nhập. Máy chủ chỉ giữ mã băm của nó. Đăng xuất là mã hết hiệu lực ngay.',
        'Khi chơi không cần tài khoản: một mã khách, để đếm số người đang chơi.',
        'Số lần nhập sai mã PIN, theo tên tài khoản và theo máy. Bộ đếm tự xóa sau khoảng một ngày.',
      ],
    },
    {
      heading: 'Số liệu ẩn danh về ván chơi',
      paragraphs: [
        'Khi một ván kết thúc, trò chơi gửi một bản đếm: độ dài ván, kiểu chơi, cách kết thúc, số phút (làm tròn 5 phút), và với mỗi lá đã gặp: mở, hoàn thành, bỏ qua, đổi lá, thích hay "không hợp".',
        'Bản đếm không có tên, tài khoản, mã thiết bị hay nội dung lá. Lá hai bạn tự viết không bao giờ được gửi. Máy chủ chỉ cộng dồn theo ngày, nên không ai biết ván nào là của ai.',
        'Hai bạn tắt việc gửi được ở mục "Gửi số liệu ẩn danh" (nhóm "Riêng tư trên máy này") trong Thiết lập.',
      ],
    },
    {
      heading: 'Người quản lý trò chơi thấy gì',
      bullets: [
        'Thấy: tên tài khoản, ngày tạo, lần đăng nhập gần nhất, số lần đăng nhập, các thiết bị đang đăng nhập (loại máy), số lá đã mở và số lá, số ảnh riêng (chỉ là con số), trạng thái tài khoản.',
        'Làm được khi cần hỗ trợ: khóa hoặc mở khóa tài khoản, đăng xuất mọi thiết bị, đặt mã PIN tạm khi hai bạn quên mã PIN, gỡ khóa do nhập sai, đổi tên, ghi chú hỗ trợ, xóa tài khoản. Mọi thao tác đều được ghi vào nhật ký quản trị.',
        'Trang quản trị không hiện lá nào hai bạn đã mở, lịch sử chơi, nội dung lá tự viết hay ảnh riêng.',
      ],
    },
    {
      heading: 'Giữ bao lâu',
      bullets: [
        'Tài khoản và bộ bài riêng: đến khi hai bạn xóa tài khoản.',
        'Đăng nhập trên một máy: hết hạn sau 180 ngày không dùng. Lịch sử các lần đăng nhập đã kết thúc được xóa sau 180 ngày.',
        'Bản sao lưu để khôi phục khi có sự cố: bản hằng ngày giữ 30 ngày, bản hằng tuần giữ 12 tuần, sau đó tự xóa.',
        'Số liệu ẩn danh: chỉ là các con số cộng dồn theo ngày, không gắn với ai.',
      ],
    },
    {
      heading: 'Xóa dữ liệu',
      bullets: [
        'Trong Tài khoản, mở "Bảo mật và thiết bị" rồi chọn "Xóa tài khoản" (cần mã PIN). Tài khoản, lá đã mở, bộ bài riêng, ảnh riêng và mọi lần đăng nhập bị xóa khỏi máy chủ ngay. Nhật ký của tài khoản trên máy đang dùng cũng bị xóa.',
        'Bản sao lưu đã có trước đó tự hết hạn theo thời gian ở trên.',
        'Dữ liệu trên một máy: xóa dữ liệu của trang web trong cài đặt trình duyệt, hoặc gỡ ứng dụng.',
      ],
    },
    {
      heading: 'Nơi lưu',
      paragraphs: [
        'Máy chủ và kho ảnh chạy trên hạ tầng Cloudflare (D1, R2). Cloudflare có thể ghi nhật ký kỹ thuật, ví dụ địa chỉ IP, theo chính sách riêng của họ. Trò chơi không lưu địa chỉ IP trong cơ sở dữ liệu của mình.',
        'Trò chơi không có quảng cáo, không bán hay chia sẻ dữ liệu của hai bạn cho ai.',
      ],
    },
    {
      heading: 'Chỉ dành cho người lớn',
      paragraphs: ['Trò chơi dành cho hai người từ 18 tuổi trở lên, cùng tự nguyện tham gia. Nếu biết có tài khoản của người chưa đủ 18 tuổi, người quản lý sẽ xóa tài khoản đó.'],
    },
    {
      heading: 'Liên hệ',
      paragraphs: [`Câu hỏi về dữ liệu, hoặc muốn được hỗ trợ xóa: ${LEGAL_CONTACT}. Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo.`],
    },
  ],
};

export const TERMS_OF_USE: LegalDocument = {
  id: 'terms',
  title: 'Điều khoản sử dụng',
  path: '/dieu-khoan',
  intro: 'Khi chơi, hai bạn đồng ý với những điều dưới đây. Chúng có để trò chơi luôn vui, an toàn và tôn trọng nhau.',
  sections: [
    {
      heading: 'Ai được chơi',
      bullets: [
        'Hai người từ 18 tuổi trở lên, cùng tự nguyện.',
        'Không dùng trò chơi với người chưa đủ tuổi, hoặc với người không muốn tham gia.',
      ],
    },
    {
      heading: 'Tự nguyện và an toàn',
      bullets: [
        'Lá nào cũng bỏ qua được. Một người muốn dừng là cả hai dừng, không cần giải thích.',
        'Tôn trọng giới hạn của nhau. Không ép buộc, không làm điều gây đau hay nguy hiểm.',
        'Trò chơi chỉ là gợi ý để vui cùng nhau, không thay cho lời khuyên của bác sĩ hay chuyên gia.',
      ],
    },
    {
      heading: 'Tài khoản',
      bullets: [
        'Một tài khoản là của chung hai bạn. Hãy giữ kín mã PIN.',
        'Không tạo tài khoản để mạo danh hay quấy rối người khác.',
        'Người quản lý có thể khóa hoặc xóa tài khoản vi phạm các điều khoản này.',
      ],
    },
    {
      heading: 'Lá và ảnh hai bạn tự tạo',
      bullets: [
        'Hai bạn chịu trách nhiệm với lá và ảnh mình tạo.',
        'Không tải lên ảnh của người khác khi họ chưa đồng ý, ảnh có trẻ vị thành niên, hay nội dung trái pháp luật.',
      ],
    },
    {
      heading: 'Dịch vụ',
      bullets: [
        'Trò chơi đang thử nghiệm và có thể thay đổi, tạm dừng hay ngừng hẳn.',
        'Dữ liệu được sao lưu thường xuyên, nhưng không bảo đảm khôi phục được mọi thứ trong mọi trường hợp.',
        'Nếu sau này có phần trả phí, giá và điều kiện sẽ được ghi rõ trước khi mua.',
      ],
    },
    {
      heading: 'Thay đổi và liên hệ',
      paragraphs: [`Khi điều khoản thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo. Liên hệ: ${LEGAL_CONTACT}.`],
    },
  ],
};

export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [PRIVACY_POLICY, TERMS_OF_USE];

/** The document a web address opens, for /rieng-tu and /dieu-khoan (a trailing slash is fine). */
export const legalDocumentForPath = (pathname: string): LegalDocument | null => {
  const path = pathname.replace(/\/+$/, '') || '/';
  return LEGAL_DOCUMENTS.find((document) => document.path === path) ?? null;
};
