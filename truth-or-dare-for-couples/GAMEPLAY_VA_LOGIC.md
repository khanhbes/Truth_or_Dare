# Truth or Dare for Couples — Tài Liệu Tổng Hợp Gameplay, Logic & Hệ Thống

> Tài liệu này được tổng hợp từ toàn bộ các file `.md` (`README.md`, `PLAN.md`), cấu hình catalog (`data/catalog/manifest.json`, `seed-bundle.json`) và mã nguồn runtime (`src/types.ts`, `src/utils/*`, `src/components/GameTable.tsx`, `RulesModal.tsx`).

---

## 1. Tổng Quan Dự Án & Kiến Trúc Hệ Thống

**Truth or Dare for Couples** là ứng dụng web dành cho cặp đôi (2 người chơi: **Người chơi 1 = Nam (`index 0`)**, **Người chơi 2 = Nữ (`index 1`)**), xây dựng bằng **React 19 + TypeScript + Vite + Tailwind CSS v4**, triển khai trên **Cloudflare Pages** kết hợp **Cloudflare D1**, **Cloudflare R2** và **Cloudflare Access**.

### 1.1. Phân tách vai trò & dữ liệu
- **Player (`/`)**: Luồng chơi công khai. Người chơi chỉ nhập tên hiển thị; server đặt cookie ID ẩn danh, không yêu cầu email/OTP/mật khẩu và không lưu IP. Tên, trang phục và thiết lập cá nhân nằm trên thiết bị (`localStorage`).
- **Tài khoản cặp đôi (Couple Session)** — mỗi cặp tự tạo tài khoản, các tài khoản độc lập hoàn toàn:
  - Đăng ký/đăng nhập theo email hoặc tên cặp đôi + **PIN bắt buộc 4–8 chữ số** (`/api/couple/register`, `/api/couple/login`, `/api/couple/session`, `/api/couple/sync-unlocked`, `/api/couple/logout`). Không còn tài khoản viết cứng trong mã nguồn; đăng nhập không tự tạo tài khoản.
  - Chống dò PIN: sai **5 lần → khóa 15 phút** (bảng `couple_login_attempts`). Tài khoản cũ có PIN rỗng bị **khóa** (`ACCOUNT_LOCKED_NO_PIN`), người dùng được mời tạo tài khoản mới.
  - **Bộ sưu tập riêng**: danh sách thẻ đã mở (`unlocked_cards`) giảm 90% lặp bài giữa các buổi chơi.
  - **Bộ thẻ riêng** (`couple_catalogs`): thẻ tự thêm của tài khoản (id `acct-…`, tối đa 300) + danh sách thẻ chung đã xóa khỏi bộ của mình (`hiddenCardIds`), lưu có `revision` chống ghi đè (`409 STALE_ACCOUNT_CATALOG`). API: `GET/PUT /api/couple/catalog`.
  - **Ảnh riêng tư**: `POST /api/couple/assets` (PNG/JPEG/WebP/GIF ≤ 2 MB) lưu R2 `couple-assets/<coupleId>/<sha256>`, chỉ chính tài khoản đọc được qua `GET /api/couple/assets/<sha256>`.
  - **Khôi phục bộ thẻ mặc định**: `POST /api/couple/catalog/reset` xóa thẻ tự thêm + ảnh riêng, hiện lại mọi thẻ đã xóa; **giữ nguyên tiến trình thẻ đã mở**.
  - Bảng D1: `couple_accounts` (migration `0003`), `couple_login_attempts`, `couple_catalogs`, `couple_assets` (migration `0004_couple_security_and_decks.sql`, API cũng tự tạo nếu thiếu).
- **Developer / Admin (`/admin`, `/api/admin/*`)**: Bảo vệ bằng **Cloudflare Access Email OTP** (JWT được API tự xác minh với `ACCESS_TEAM_DOMAIN` và `ACCESS_AUD`). Admin quản lý catalog thẻ, cấu hình xác suất, xem thống kê người chơi (online trong 2 phút gần nhất, hoạt động 24h, tổng thiết bị), xuất/nhập gói `.todbackup.zip` (có dry-run) và tạo snapshot thủ công.
- **Đồng bộ Catalog thời gian thực**:
  - Player kiểm tra `datasetRevision` mỗi **10 giây** và khi quay lại tab. Bản cập nhật từ Admin tự tải về; lỗi mạng không ghi đè cache hợp lệ.
  - Snapshot local dự phòng đặt tại `data/catalog/`:
    - `catalog.json`: **235 thẻ hiển thị** (108 thẻ hệ thống + 131 thẻ custom + 78 bản ghi đè − 4 thẻ hệ thống đã xóa).
    - `seed-bundle.json`: Cấu trúc nhập cloud kèm cấu hình `progressionConfig`, `luxuryProgressionConfig`, `deletedSystemCardIds`.
    - `assets/`: **59 ảnh minh họa** định danh theo SHA-256 bất biến.
    - `manifest.json`: Checksum SHA-256 cho toàn bộ payload và ảnh.

---

## 2. Thiết Lập Ván Chơi & Mô Hình Dữ Liệu

### 2.1. Thiết lập mặc định (`DEFAULT_GAME_SETTINGS`)
| Thiết lập | Mặc định | Tùy chọn |
| :--- | :--- | :--- |
| Cấp độ (`levels`) | `['gentle', 'intimate', 'passionate']` | Bật/tắt từng cấp: Nhẹ nhàng (`gentle`), Thân mật (`intimate`), Nồng nhiệt (`passionate`) |
| Chế độ vòng (`roundsMode`) | `'unlimited'` | Màn Thiết lập luôn dùng `'unlimited'`; ván khép lại bằng lá Have Sex hoặc nút **Kết thúc ván** (`'target'` chỉ còn trong dữ liệu cũ) |
| Riêng tư (`privacyDefault`) | `true` | Che mờ nội dung thẻ cho tới khi người rút chạm để xem |
| Kiểu rút (`drawMode`) | `'random'` | `'random'` (hệ thống chọn Truth/Dare) hoặc `'choose'` (người chơi tự chọn Truth hoặc Dare nếu còn bài hợp lệ) |
| Luật phạt trang phục (`penaltyClothingEnabled`) | `true` | Từ **20% Tim Hồng**, khi chọn **Bỏ qua**, đề xuất cởi 1 món đồ hợp lệ (luôn tùy chọn, có thể từ chối). Trước 20% bỏ qua không bị phạt |
| Độ dài ván (`gameLength`) | `'standard'` | `'standard'` (Vừa, khoảng 70 phút) hoặc `'short'` (Ngắn, khoảng 40 phút). Xem 4.2c |
| Giới hạn (`limits`) | không giới hạn | Bỏ nhóm tư thế (Oral cùng nhau, Oral, Hand, Tư thế khác; Have Sex luôn có) và **Giữ đồ lót**. Xem 4.2c |
| Kiểu chơi (`playStyle`, `remix`) | `'classic'` | `'classic'` (Cổ điển, như trước giờ) hoặc `'remix'` (Biến tấu) với hai công tắc `remix.newEvents` và `remix.partnerCards`, cả hai bật khi chọn Biến tấu. Cài đặt và ván lưu trước đây đọc là Cổ điển (`hydrateRemixOptions`, `usesRemix`). Xem 4.2d |
| Nút Ẩn nhanh (`quickHide`) | `false` | Bật thì có nút con mắt trên bàn và phím `H` (xem 3.2d). Cài đặt lưu trước đây không có trường này: tắt |
| Trang phục (`outfits`) | `[MALE_DEFAULT, FEMALE_DEFAULT]` | Tùy chỉnh từng món đồ (kiểu dáng + màu trong 8 màu chuẩn) |

### 2.2. Đối tượng lượt (`TurnAudience`)
- Trường `turnAudience` nhận giá trị `'male' | 'female' | 'both'` và **chỉ quyết định lượt của ai được rút thẻ đó**:
  - `'male'`: chỉ rút ở lượt Người chơi 1 (Nam, `actorIndex === 0`).
  - `'female'`: chỉ rút ở lượt Người chơi 2 (Nữ, `actorIndex === 1`).
  - `'both'`: rút được ở cả hai lượt.
- **Người rút thẻ luôn là người thực hiện chính, nhận sao (`★`), điểm hoàn thành và chịu luật phạt** (nếu bỏ qua).
- Tương thích ngược: dữ liệu cũ dùng `audience` hoặc `recipient` (kể cả `'current'`) vẫn được hydrate sang `TurnAudience` (`'current'` → `'both'`).

### 2.3. Quy tắc sắp xếp bộ sưu tập (`compareCollectionCards`)
Dùng chung một comparator duy nhất cho Player, Admin, export và catalog materialized (thẻ custom chen đúng vị trí theo metadata, không bị dồn xuống cuối):
1. **Deck**: `standard` trước `position`.
2. **Nếu là `standard` (Bài thường)**:
   - Cấp độ: `gentle` → `intimate` → `passionate`
   - Số sao: `1★` → `5★`
   - Loại bài: `truth` → `dare`
   - Đối tượng lượt: `both` → `male` → `female`
   - ID tự nhiên (`Intl.Collator('vi', { numeric: true, sensitivity: 'base' })`)
3. **Nếu là `position` (Bộ Tư Thế)**:
   - `orderGroup`: `1` (Oral) → `2` (Blowjob) → `3` (Handjob) → `4` (Have Sex)
   - Số sao: `6★` → `10★`
   - Family: `oral` → `blowjob` → `handjob` → `other` → `have_sex`
   - Đối tượng lượt: `both` → `male` → `female`
   - ID tự nhiên.

---

## 3. Vòng Lặp Gameplay & Các Giai Đoạn (`JourneyPhase`)

Trò chơi gồm 4 trạng thái hành trình:
`standard` (Tim Hồng 0% → 100%) → `position_consent` (Đồng thuận & chuẩn bị trang phục) → `position` (Luxury 0% → 100%) → `final` (Lá tối thượng Have Sex).

### 3.1. Vòng lặp một lượt chơi
1. **Rút bài (`idle` → `selecting_type` → `shuffling` → `drawing` → `drawn`)**:
   - Nếu `drawMode === 'choose'`, hai lựa chọn **Sự thật** / **Thử thách** luôn hiện, lựa chọn nào không còn lá hợp lệ thì bị khóa kèm lý do. **Sự thật cũng bị khóa khi lượt này đến hẹn cởi đồ hoặc Tim Hồng đã đầy** (`getTruthLockReason`), để "Tự chọn" không né được lịch cởi đồ.
   - Lưu **snapshot xác suất tại thời điểm rút** để hiển thị "Tỷ lệ lúc rút" trong khi lá bài đang mở.
   - Một bộ bài xuyên suốt: xáo (600ms) → nhấc (160ms) → lật 3D (660ms), tổng dưới 1,6 giây; chạm vào bài hoặc bấm **"Mở nhanh"** để bỏ qua. Thông số nằm ở `src/utils/motionTokens.ts`. Ảnh của lá được tải trước trong lúc xáo.
   - Lá bay về bảng của người thực hiện khi xong; dải **"Đến lượt…"** báo người kế tiếp.
2. **Đếm giờ (`cardTimer.ts`)**:
   - Giá trị hợp lệ: số nguyên `1..3600` giây; `timerSeconds === null` tắt đếm giờ tường minh.
   - **Dare**: không khai báo → mặc định **60 giây**. **Truth**: chỉ có đồng hồ khi lá khai báo `timerSeconds`.
   - **Tư thế**: lá không khai báo vẫn có **giờ gợi ý theo sao** (`suggestPositionSeconds`): 6★ 90s · 7★ 100s · 8★ 110s · 9★ 120s. Lá Have Sex không có. Đồng hồ là **tùy chọn** (nút "Đếm giờ"), không chặn nút hoàn thành.
   - Lá Standard có timer: phải bấm **"Bắt đầu · 60s"** trước khi xác nhận hoàn thành; vẫn **bỏ qua được trước khi bấm đếm giờ**.
   - Khi đang đếm: **vòng giờ quanh lá** (nhìn được từ xa), nút **+15s / +30s** (tối đa 3600s, dùng được cả sau khi hết giờ), 10 giây cuối vòng giờ sáng lên và đập theo từng giây, máy rung nhẹ mỗi giây (lá ngắn hơn 30 giây: từ 1/3 thời gian cuối; `getTimerPhase`), 5 giây cuối đổi đỏ, có tiếng tích và rung mạnh hơn, **giữ sáng màn hình** (`useWakeLock`, tự nhả sau 10 phút không chạm).
   - Đồng hồ **tạm dừng** khi mở bất kỳ hộp thoại nào (Luật, Bộ sưu tập, Thống kê, Tài khoản, Tạm dừng, Kết thúc ván) và khi ẩn nhanh hoặc rời tab.
3. **Xử lý kết quả (`CardResolutionEvent`)**:
   - Mỗi lần kết thúc lá bài sinh một event chống ghi trùng (idempotent) với trạng thái: `'completed' | 'skipped' | 'rerolled' | 'passed' | 'final_viewed'`.
   - **Hiệu ứng đặc biệt `pass_turn`** (ví dụ `g-d-14`): không có timer (`timerSeconds: null`), hiển thị nút **"Chuyển lượt"**, mở khóa lá trong Bộ sưu tập, **không cộng sao, không cộng thân mật, không phạt**.
   - **Hiệu ứng trang phục (`clothingEffect`)**: nếu lá có `remove_garment` (1 người hoặc cả 2) hoặc `swap_garments`, hệ thống mở dialog xử lý trang phục trước khi commit kết quả hoàn thành.
   - **Bỏ qua (`skipped`)**: mở `PenaltyPrompt`. Nếu bật `penaltyClothingEnabled`, Tim Hồng ≥ 20% và người chơi còn đồ hợp lệ, có thể chọn **"Bỏ một món đồ"** hoặc **"Không phạt"**: hai lựa chọn ngang hàng (dưới 20% lựa chọn cởi bị khóa kèm lý do).
   - **Lá nhẹ hơn** (`selectLighterJourneyCard`): mỗi người **một lần mỗi ván, miễn phí**, đổi lá Standard đang mở (từ 2★) sang lá ở bậc sao thấp hơn gần nhất còn lá, ưu tiên cùng loại, không bao giờ là lá cởi đồ. Có ở dưới lá và trong hộp Bỏ qua. Không tính là bỏ qua, không phạt, không tiêu sao; lịch cởi đồ đang gắn trên lá được lùi như khi đổi bài.
   - **Hoàn tác 5 giây** (nút trên thông báo hoặc phím `Z`): sau Hoàn thành/Bỏ qua lấy lại nguyên trạng lượt vừa rồi (%, sao, đồ, lịch cởi, bài đã dùng, đồng hồ). Lá mới chỉ vào Bộ sưu tập khi hết 5 giây, khi rút lá kế, hoặc khi rời trang. Rê chuột lên thông báo thì thời gian dừng lại.
   - **Tạm dừng** (nút hoặc phím `P`) mở bất kỳ lúc nào: chơi tiếp, bỏ lá đang mở **không phạt**, hoặc kết thúc ván.
   - **Cảnh cởi đồ**: bàn tối lại, đèn rọi người cởi → món đồ bay ra → cộng %/sao → chuyển lượt. Lượt bị khóa cho tới khi cảnh xong.
   - **Ăn mừng theo cấp**: lá thường chỉ có tia sáng nhỏ; confetti dành cho món đồ đầu tiên, mốc 25/50/75/100%, mở Bộ Tư thế và lá cuối (`src/utils/confetti.ts`, vẽ ngay trên trang: worker của thư viện dựng từ chính mã nguồn của nó nên hỏng khi bản build đổi tên biến).
   - **Mở khóa Bộ sưu tập**: Chỉ mở khóa thẻ khi **hoàn thành** (`completed`), **chuyển lượt hợp lệ** (`passed`), hoặc **xác nhận Have Sex** (`final_viewed`). Đổi bài (`rerolled`) hoặc bỏ qua (`skipped`) không mở khóa lá bài.
4. **Đổi lượt**: Chuyển `currentPlayerIndex` (`0 ↔ 1`), tăng `currentRound`, cập nhật `clothingJourney` và `cardDirectorState`.

### 3.2. Điều kiện kết thúc ván (`GameEndReason`) & Bảng Tổng Kết (`SummaryModal`)
1. `'have_sex'`: Chọn 1 trong 3 lá **Have Sex** úp và xác nhận (xem 6.3).
2. `'pink_complete'`: Đạt **100% Tim Hồng** và chọn dừng lại thay vì bước vào Bộ Tư Thế.
3. `'no_cards'`: Hết lá bài hợp lệ / cấu hình không còn trọng số khả dụng.
4. `'manual'`: Bấm nút **"Kết thúc ván"** trên bàn chơi (có hộp xác nhận) bất kỳ lúc nào.

- **Khép ván (`ClosingRitual`)** đứng trước bảng tổng kết: **nghỉ và ôm** (thở cùng nhau 1 phút nếu muốn) → **mỗi người chọn khoảnh khắc thích nhất** trong ván (`pickHighlights`, tối đa 9 lá, hoặc "Cả buổi tối") → **lời nhắn cho nhau** (tối đa 240 ký tự). Bước nào cũng bỏ qua được và lùi lại được (nút mũi tên hoặc nút Back của máy, lựa chọn vẫn giữ). Ván dừng tay khi chưa xong 5 lá thì vào thẳng tổng kết.
- **Nhật ký ván (`gameJournal.ts`)**: chỉ lưu khi bấm "Lưu vào nhật ký"; nằm trong `localStorage` của máy (`tod_couples_journal`), tách theo tài khoản, tối đa 60 trang, xóa từng trang ở nút **Nhật ký** ngoài màn đầu. Không gửi lên server.
- **Huy hiệu tình cảm trong `SummaryModal`**: 🌸 *Gắn kết nhẹ nhàng* (tới 40%) · 🔥 *Thân mật đắm say* (41–75%) · 💋 *Nồng nhiệt* (trên 75%) · ✨ *Đã mở Bộ Tư thế* · 💞 *Hành trình trọn vẹn* (đã mở lá cuối). Mỗi cách kết thúc có một câu riêng (`ENDING_COPY`).
- Hiển thị thêm: tổng lá hoàn thành, món đã cởi, Tư thế đã làm; sao kiếm/còn và món đã cởi của từng người; sao từ "Đoán ý" và các lần tiêu ví chung.
- Giữa ván: **"Chơi tiếp"** là nút chính; **"Bỏ ván, chơi lại"** và **"Đăng xuất"** luôn hỏi lại. Sau khi ván kết thúc, con trỏ nằm ở tiêu đề nên bấm thừa Space không mở ván mới.

### 3.2b. Ván chơi được giữ lại (`gameSession.ts`)
- Cả ván (lượt, %, đồ, sao, lá đang mở, lịch cởi đồ, bài đã dùng, sự kiện, hai lá đang chọn, quyền "Lá nhẹ hơn", màn chọn lá cuối) **tự lưu trên máy** (`localStorage`), hạn **24 giờ**, chỉ khôi phục cho đúng tài khoản; xóa khi ván kết thúc, bỏ ván hoặc đăng xuất. Không gửi lên server.
- **F5** mở lại đúng ván; mở trang ở tab khác hoặc sau khi đóng trình duyệt thì màn đầu có **"Tiếp tục ván"**. Lá đang mở được úp lại để không lộ nội dung.
- Nút **Back** của trình duyệt đóng hộp thoại đang mở trước; ở bàn chơi thì hỏi trước khi kết thúc.
- Lỗi giao diện không còn làm trắng trang: `ErrorBoundary` hiện "Bàn chơi gặp trục trặc" và cho khôi phục ván.
- Lá mở lúc mất mạng được gộp với danh sách trên server khi cùng tài khoản (`unlockSync.ts`); cửa sổ Tài khoản báo phần chưa đồng bộ. Kiểm tra phiên và đồng bộ lá mở có giới hạn 8 giây, quá hạn thì vẫn vào chơi được.

### 3.2c. Phím tắt
`Space`/`Enter` làm nút chính (rút, mở, bắt đầu, hoàn thành) · `S` bỏ qua · `R` đổi lá · `Z` hoàn tác · `P` tạm dừng · `H` ẩn nhanh · `Esc` đóng hộp thoại. Nút chính tự nhận con trỏ ở mỗi trạng thái, nên chơi trọn ván chỉ bằng Space.

### 3.2d. Riêng tư, hướng dẫn và âm thanh
- **Ẩn nhanh** (chỉ khi bật **Nút Ẩn nhanh** ở Thiết lập, mặc định tắt; nút con mắt hoặc phím `H`, kể cả khi đang mở hộp thoại): cả màn hình thành một trang "Ghi chú" có ngày hôm nay và một ô chữ gõ được (`data/quickNotes.ts`, dùng chung với app). Lần mở đầu có sẵn vài dòng việc vặt, những lần sau hiện đúng chữ đã gõ. Chữ tự lưu sau khoảng 300 ms và khi đóng trang, chỉ nằm trên máy này (khóa `tod_couples_quick_notes`). Tên và biểu tượng tab đổi theo, âm thanh tắt ngay, đồng hồ dừng, lá úp lại (nội dung rời khỏi DOM). Nút "Xong" hoặc `H` (khi không đang gõ trong ô chữ) đưa ván trở lại. Rời tab giữa ván luôn úp lá và dừng đồng hồ; tên tab chỉ đổi khi đã bật Ẩn nhanh.
- **Lời chào** (`WelcomeTour`, chữ ở `data/welcomeGuide.ts`, web và app đọc chung): mỗi lần mở trò chơi (web: mỗi lần tải trang; app: mỗi lần mở app), ở màn đầu, trước Thiết lập. Cùng phong cách "Cách chơi & luật phạt", nhấn vào điểm vui của trò chơi: 5 thẻ, mỗi thẻ một hình động chạy lặp, huy hiệu số vàng, tiêu đề và 2–3 chip từ khoá. Từ 03/12 thẻ không còn câu nào (chủ dự án muốn lời chào ít chữ nhất có thể). Chip của lời chào to hơn chip thường: chữ 15px, icon 18px, ở cả web và app.
  - Các thẻ và chip:
    - Chào hai bạn! (Sự thật · Thử thách · Tim Hồng tăng)
    - Nóng dần, cởi dần (Lá nóng dần · Cởi từng món · Theo lá bài)
    - Luôn có bất ngờ (Lá bất ngờ · Hộp quà · Biến tấu). Hình vẫn chiếu ba sự kiện Đoán ý nhau · Đổi vai · Nhân đôi (`WELCOME_SCENE_EVENTS`).
    - Đích đến: Bộ Tư thế (Tim Hồng đầy · Cả hai gật đầu · Chọn 1 trong 3)
    - Hai bạn luôn cầm lái (Bỏ qua · Tạm dừng · Từ dừng)
  - `welcomeGuide.test.ts` kiểm các điều sau:
    - không thẻ nào có câu;
    - mỗi thẻ có 2–3 chip;
    - mỗi chip tối đa 16 ký tự và 4 từ;
    - đủ các từ khoá chính, trong đó có Bỏ qua, Tạm dừng và Từ dừng.
  - Bot đo ở 390×844: cả 5 thẻ nằm trong màn, chip xuống 2–3 hàng.
  - Hình dựng từ chính các mảnh của bàn chơi (lá bài, Tim Hồng, hai nhân vật chibi). Mỗi hình là một vòng 6–7 giây, khung cuối trùng khung đầu nên lặp không giật; chỉ hình của thẻ đang xem chạy. Nhân vật chỉ bỏ áo ngoài (hai lớp hình mờ chuyển), đồ lót luôn còn. Chỉ transform và opacity chuyển động, chữ trong hình từ 12px.
  - Không có nút dừng (chủ dự án chọn, 01/12): hình lặp liên tục. Ai cần hình đứng yên thì bật giảm chuyển động trong máy (WCAG 2.2.2).
  - Giảm chuyển động: mỗi hình đứng yên ở khoảnh khắc nói rõ nhất của vòng, đổi thẻ chỉ mờ chuyển.
  - Lướt bằng nút, chấm tròn, phím ←/→ hoặc vuốt; "Chơi thôi!" bắn tim. Bỏ qua, Esc, Back hay chạm ra ngoài đều đóng, và lời chào không hiện lại cho tới lần tải trang (app: lần mở app) sau. Máy không ghi nhớ đã xem, và không có nút "Xem lại lời chào".
  - Không hiện khi có ván dở; tải lại giữa ván thì về thẳng bàn chơi. Hai trường hợp này bỏ qua lời chào của lần tải đó, nên nó không bật ra khi quay về màn đầu (web: `welcomeWanted` trong `App.tsx`; app: biến cấp module trong `app/index.tsx`).
  - Mã: web `components/welcome/` (`WelcomeArt.tsx`, `welcome.css`: mỗi phần chuyển động chạy theo vòng `--loop` của hình, đứng yên bằng `animation-delay` âm theo `--still`); app `components/welcome/WelcomeArt.tsx` (Reanimated: một frame callback chạy vòng, mỗi phần đọc keyframes giống web).
- **Hướng dẫn lần đầu** (`TableGuide`): ba bước ngay trên bàn ở lượt đầu của ván đầu tiên trên máy, bỏ qua được, xem lại trong Luật.
- **Cách chơi & luật phạt** (`RulesModal`; chữ ở `data/rulesGuide.ts`, web và app đọc chung; hình ở `components/rules` của mỗi bên, cùng nhịp):
  - 4 thẻ. "Cách chơi" kể một ván bằng 7 cảnh đánh số. Mỗi cảnh có một hình động nhỏ dựng từ chính các thành phần của bàn chơi (lá bài, hai nhân vật, Tim Hồng, sao), một tiêu đề và một câu ngắn.
  - "Luật phạt", "Sao" và "An toàn" để tra nhanh: lưới icon, bảng giá sao, thứ tự cởi đồ và luật vàng. Ô nào tên đã đủ nghĩa thì không có chữ phụ.
  - Chỉ nói điều người chơi cần biết trước khi vào bàn. Thứ gì bàn chơi tự giải thích lúc nó xảy ra thì không nhắc: dải "Kèm theo", cách chơi từng sự kiện, câu hỏi nhịp ở 50%, Biến tấu (đã có ở Thiết lập), phần cuối ván.
  - Hình lặp liên tục khi còn trong tầm nhìn (từ 60% trở lên): chạy cảnh, giữ khung cuối 1,8 giây (khung này tự nói đủ ý), mờ đi 0,3 giây rồi chạy lại từ đầu. Ra khỏi tầm nhìn thì dừng; vào lại thì chạy từ đầu. Không có kiểu chạm để xem lại. Giảm chuyển động thì chỉ hiện khung cuối. Hình chỉ dùng transform và opacity; chữ trong hình từ 12px.
  - Hình nhân vật chỉ bỏ đồ ngoài.
  - Bảng tỉ lệ và các con số tăng Tim Hồng không còn trong phần luật; Admin vẫn chỉnh ở trang Admin.
  - Mỗi nền tảng chỉ hiện phần nó có (`selectGuideTabs`). Test giữ bản web dưới 20% số chữ của bản 6 thẻ trước (1.762 → 313 âm tiết) và giới hạn độ dài từng câu.
- **Âm thanh** (`audio.ts`): mỗi sự kiện một tiếng riêng; nhạc nền tổng hợp tại chỗ, đổi sắc thái theo độ nóng của ván (ba bậc), nhỏ lại khi tạm dừng, có nút nhạc trên thanh đầu. Rung có công tắc riêng, không phụ thuộc tắt tiếng.
  - Cao độ, độ dài và âm lượng của các tiếng ngắn (lật bài, xáo bài, cởi đồ, hoàn thành, tích, chuông hết giờ và các tiếng sự kiện) nằm trong `data/soundBank.ts`. App dùng chung file này và phát bản WAV dựng sẵn từ đó. Sửa file này thì chạy `npm run render:sounds` trong app; nếu quên, `check:shared` sẽ báo. App chưa có nhạc nền.

### 3.2e. Chơi lại nhanh, Thiết lập và thanh đầu bàn chơi (Đợt 1, 30/11)
Bảy chỉnh sửa từ góc nhìn người chơi. Web làm trước, app theo sau; chữ chung nằm ở `data/gameOptions.ts`.
1. **Chơi lại nhanh** (`REPLAY_TEXT`):
   - Màn đầu có thẻ **"Chơi như lần trước"** với một dòng tóm tắt (`describeSetup`: kiểu chơi, cấp độ, độ dài, giới hạn), ô tick 18+ ngay trên thẻ và nút **"Vào bàn"**.
   - Thẻ chỉ hiện sau khi đã có một ván bắt đầu từ Thiết lập (khóa `tod_couples_last_setup`).
   - Bảng tổng kết cuối ván tách thành **"Chơi lại như cũ"** và **"Đổi thiết lập"**.
   - 18+ vẫn hỏi mỗi ván, không bao giờ nhớ (`ConsentCheck` dùng chung).
2. **Thiết lập**:
   - Giới hạn của hai bạn nằm trong bước 2 **"Mức độ và giới hạn"**, ngay sau cấp độ, kèm chip tóm tắt.
   - Một dòng giải thích **Tim Hồng** và **Bộ Tư thế** (`SETUP_TERMS_TEXT`).
   - Nhãn rõ hơn: **Oral cùng lúc** / **Oral một người**.
   - Khung tóm tắt không còn lặp từng tùy chọn.
3. **Thanh đầu bàn chơi**:
   - Ngoài thanh chỉ còn Âm thanh, Ẩn nhanh (nếu bật), Tạm dừng và nút **"Thêm"** có chữ.
   - Menu "Thêm" có ở mọi kích thước và mục nào cũng có chữ. Ở màn rộng giờ đã tắt được Rung.
4. **Nói rõ tiến trình**:
   - Dưới Tim Hồng luôn có một dòng gợi ý (`describeProgressHint`): "đầy thì mở Bộ Tư thế", "còn N món nữa là mở Bộ Tư thế", "đầy thì tới lá cuối".
   - "Độ nóng" có câu giải thích trong popover.
   - Ví sao có nhãn "Ví sao" cả trên điện thoại, và có mục "Sao để làm gì".
5. **Tiêu sao có hoàn tác**:
   - Tăng khó, Đổi lá và Đổi lá Tư thế hiện thông báo kèm **Hoàn tác 5 giây**, giống Hoàn thành/Bỏ qua (`TurnCheckpoint` loại `spend`).
   - Lá cuối khép ván bằng **"Giữ để khép lại ván"** (giữ khoảng 1 giây), không bấm nhầm được.
6. **Web và app cùng chữ**: "Bộ Tư thế" thay cho "Luxury" ở mọi chỗ người chơi thấy, quy tắc "Lá nhẹ hơn" chỉ một câu, Thiết lập của app dùng chữ và kiểm tra của web.
7. **Góp ý từng lá** ("Không hợp với tụi mình", "Lá này có lỗi"): xem 8.2c. Bảng tổng kết đếm số lá đã đánh dấu trong ván.

### 3.2f. Thiết lập cho người chơi mới (30/11)
Đánh giá màn Thiết lập từ góc nhìn người chơi lần đầu. Chủ dự án chọn hướng sửa; web và app cùng làm, chữ chung ở `data/gameOptions.ts`.
- **Mức độ không đổi hành trình:** Bộ Tư thế và Have Sex luôn có, dù chỉ chọn Nhẹ nhàng (`App.tsx` giữ bộ `position`). Chủ dự án giữ như vậy, và `SETUP_TERMS_TEXT` giờ nói rõ điều này.
- **Giới hạn luôn mở**, không gập:
  - 4 nhóm xếp lưới 2 cột, Have Sex chiếm cả hàng, cộng thêm "Giữ đồ lót".
  - Have Sex ghi "Hai bạn khép lại ván lúc nào cũng được" (`HAVE_SEX_LOCKED_TEXT`).
  - Khi chưa bỏ nhóm nào thì ghi **"Chưa đặt giới hạn"** (`NO_LIMITS_TEXT`), thay cho "Không giới hạn".
- **Từ dừng:** thêm một dòng giải thích (`STOP_WORD_TEXT`, gợi ý "Đèn đỏ"):
  - web: dưới ô 18+;
  - app: cuối khung giới hạn, vì thanh 18+ của app không còn chỗ.
- **Tùy chọn thêm:**
  - Kiểu chơi, Độ dài, Sự thật hay Thử thách và Hỏi cởi khi bỏ lá vẫn nằm ngoài.
  - Che lá, Ẩn nhanh và Gửi số liệu ẩn danh gom vào hàng gập **"Riêng tư trên máy này"**, có tóm tắt (`describePrivateGroup`).
  - Gửi số liệu vẫn bật sẵn.
- **Chữ:**
  - Cổ điển "Bản gốc: …".
  - Câu phạt "Khi ván đã ấm lên (Tim Hồng từ 20%)".
  - Tên kiểu trang phục chuyển sang tiếng Việt và đứng được một mình, ví dụ "Quần jean", "Quần lót boxer ôm", "Áo ngực ren mỏng". `id` giữ nguyên nên thiết lập cũ vẫn đọc được.
- **Web, màn hẹp (dưới `lg`):**
  - Bỏ khung tóm tắt, vì các bước nằm ngay phía trên.
  - Bỏ dòng phụ của 4 ô nhóm.
  - Bỏ chip "3/3"; bước 2 hiện số thay vì dấu tick.
  - Ở 390×844 trang dài 2.914 px (trước là 3.074), dù giới hạn giờ luôn mở.

### 3.2g. Thiết lập theo trang (01/12)
Màn Thiết lập thành **5 trang ngắn**, thay cho trang cuộn dài của 3.2e–3.2f. Mỗi trang mở đầu bằng một hình phản ứng theo lựa chọn, nên chữ còn ít. Chủ dự án chọn: 5 trang, hình phản ứng (không lặp), làm cả web và app.
- **Chữ:**
  - `data/setupGuide.ts` (dùng chung với app) giữ các trang, chữ nút và gợi ý ngắn.
  - `data/gameOptions.ts` giữ chữ của từng lựa chọn, nay đã rút gọn.
  - `setupGuide.test.ts` kiểm chữ vẫn ngắn và các ý bắt buộc vẫn còn.
- **5 trang:**
  1. **Hai người chơi:**
     - Lựa chọn: tên và biểu tượng của từng người.
     - Hình: hai nhân vật mặc đúng trang phục đang chọn, bong bóng tên trên đầu, số món bên cạnh.
     - Chạm nhân vật (hoặc nút "N món") thì bộ chỉnh trang phục thay chỗ các ô tên; "Xong" quay lại.
  2. **Độ nóng:**
     - Lựa chọn: ba ô mức độ.
     - Hình: ba lá 🌸 🔥 💋; mức được chọn đứng lên, mức bị bỏ hạ xuống và mờ. Tim Hồng chạy tới Bộ Tư thế, lá này luôn sáng.
     - Dòng `SETUP_TERMS_TEXT` nói mức nào cũng tới Bộ Tư thế.
  3. **Giới hạn:**
     - Lựa chọn: 4 nhóm, Have Sex có khóa, "Giữ đồ lót" và "Hỏi cởi 1 món khi bỏ lá".
     - Hình: 5 lá úp của Bộ Tư thế. Nhóm bị bỏ thì lá đó nghiêng đi, mờ và có dấu ✕.
     - Hình không có chữ hay hình vẽ nhạy cảm.
  4. **Cách chơi:**
     - Lựa chọn: Cổ điển / Biến tấu (Biến tấu mở thêm hai công tắc), Độ dài ván, Rút lá (Ngẫu nhiên / Tự chọn).
     - Hình:
       - Tự chọn: Sự thật và Thử thách xòe ra hai bên bộ bài.
       - Ngẫu nhiên: hai lá nằm trong bộ bài, kèm dấu xáo.
       - Biến tấu: xúc xắc, bịt mắt và cây bút bật lên.
       - Đồng hồ ghi số phút.
  5. **Sẵn sàng:**
     - Ô 18+ (kèm dòng từ dừng) đứng đầu trang, vì đó là việc chính của trang.
     - Tiếp theo là các chip tóm tắt (bấm chip thì về trang đó) và hàng gập "Riêng tư trên máy này".
     - Hình: hai nhân vật quay vào nhau; trái tim sáng lên khi tick 18+.
- **Đi giữa các trang:**
  - Thanh 5 bước ở trên. Bấm bước nào thì mở bước đó; bước đã qua có dấu ✓.
  - Hàng nút nằm ở đáy màn hình: ← và **Tiếp**. Ở trang cuối là **Vào bàn chơi** và dòng "Còn thiếu: …" (app: dòng này hiện trong ô 18+, ô dùng chung với "Chơi lại như cũ").
  - Tên trống hoặc trùng nhau thì không rời được trang 1, kể cả khi bấm thanh bước. Lỗi hiện ngay ô tên và con trỏ được đặt vào đó.
  - Trang mới trượt vào (giảm chuyển động thì chỉ mờ chuyển). Con trỏ chuyển tới tiêu đề trang; trên app, trình đọc màn hình đọc "Bước N trên 5" và tên trang. Không có thao tác vuốt.
- **Hình** (`components/setup/` ở cả web và app):
  - Hình chạy một lượt khi mở trang.
  - Khi đổi lựa chọn, chỉ phần liên quan chuyển động, khoảng 0,3–0,6 giây, rồi đứng yên. Hình không lặp nên không cần nút dừng.
  - Nhân vật ở màn này không đung đưa, không thở, không chớp mắt. Cởi hay mặc đồ vẫn có hiệu ứng.
  - Khi bật giảm chuyển động, hình hiện ngay trạng thái mới.
  - Chỉ transform và opacity chuyển động; chữ trong hình từ 12px.
- **Bố cục:**
  - Web, dưới `lg`: các phần xếp dọc, hàng nút dính đáy.
  - Web, từ `lg`: hai cột, hình và tiêu đề bên trái, lựa chọn bên phải.
  - App (xoay ngang): giống web từ `lg`, hình rộng 288×168.
    - Thanh bước nằm cùng hàng với "Quay lại" và nút Luật.
    - Lựa chọn cuộn trong cột phải; hàng nút đứng yên dưới cột đó.
    - Khi mở bộ chỉnh trang phục, hình vẫn ở bên trái: chỉnh món nào thì thấy ngay trên nhân vật.
- **Vẫn giữ các quyết định ở 3.2f:**
  - Bộ Tư thế và Have Sex luôn có.
  - Giới hạn luôn hiện.
  - Từ dừng chỉ là một dòng.
  - Gửi số liệu bật sẵn, nằm trong nhóm gập.
  - Chưa bỏ nhóm nào thì ghi "Chưa đặt giới hạn".
  - `GameSettings` không đổi, nên thiết lập cũ và "Đổi thiết lập" vẫn đọc được.
- **Móc cho bot:**
  - Web dùng `data-action`; app dùng cùng tên làm `testID`.
  - Nút: `setup-next`, `setup-back`, `setup-step-<trang>`, `setup-start`, `summary-<trang>`, `edit-outfit-1|2`, `outfit-done`.
  - App thêm: chip tóm tắt là `summary-players|levels|style|length|limits`; `setup-figure-1|2` (chạm nhân vật), `avatar-1|2`, `name-1|2`, `outfit-of-1|2`, `outfit-slot-<món>`, `outfit-toggle-<món>`, `setup-art-<trang>`, `setup-page-<trang>`, `setup-page-title`, `level-<mức>`, `draw-<cách>`.
  - Các `data-field` cũ vẫn giữ.
  - `scripts/smoke-game.mjs` đi qua 5 trang bằng `setup-next`; với `--style remix` thì chọn Biến tấu ở trang 4.

### 3.2h. Trang chủ sân khấu (01/12)
Màn đầu trước đây gần như chỉ có chữ. Giờ nó có một sân khấu hoạt hình bên cạnh chữ. Chủ dự án chọn: bố cục sân khấu hai cột, thanh trên cùng gọn lại, 3 điểm nhấn thay cho chip, nút Chế độ Admin nhỏ lại, nền ánh đèn ấm; làm cả web và app.
- **Chữ:** `data/homeGuide.ts` (dùng chung với app) giữ phụ đề, 3 điểm nhấn (Nóng dần · Cởi dần · Bộ Tư thế, icon Flame · Shirt · Sparkles), chữ nút "Bắt đầu chơi" và dòng 18+. `homeGuide.test.ts` kiểm số điểm nhấn và độ dài chữ.
- **Bố cục web** (`IntroScreen.tsx`, khối `.intro-screen` trong `index.css`):
  - Thanh trên: Nhạc bên trái; Bộ sưu tập và Tài khoản (hoặc Đăng nhập) bên phải, cùng một kiểu nút. Nút tài khoản có viền vàng nhạt. Dưới 420px, Bộ sưu tập chỉ còn icon.
  - Từ 1024px, hoặc điện thoại xoay ngang: hai cột, chữ bên trái, sân khấu bên phải. Hẹp hơn thì sân khấu nằm trên tiêu đề.
  - Cột chữ: tiêu đề vàng, phụ đề, hàng 3 điểm nhấn (không viền, không nền, để không trông như nút), nút chính hoặc thẻ "Ván đang chơi dở" / "Chơi như lần trước", rồi "Cách chơi & luật phạt" và "Nhật ký". Ngọn nến, 3 chip mức độ và câu mô tả đã bỏ; Chế độ Admin vẫn có câu riêng.
  - Chân trang: dòng 18+; "Chế độ Admin" là chữ nhỏ, mờ (`AdminModeButton quiet`), vùng chạm vẫn từ 44px.
  - Nút chính luôn thấy ngay, không cần cuộn, ở 390×664, 390×844, 1366×768 và 1920×1080, với cả 3 trạng thái (mới, có ván dở, chơi như lần trước). Màn thấp thì sân khấu nhỏ lại.
  - Điện thoại đang hiện thẻ (`data-card="saved|replay"`): hai bạn đã từng chơi, nên hàng điểm nhấn nhường chỗ cho thẻ. Sân khấu ẩn khi màn cao từ 760px trở xuống (thẻ ván dở) hoặc từ 820px trở xuống (thẻ "Chơi như lần trước", thẻ cao hơn vì có ô 18+). Từ 700px trở xuống, thẻ "Chơi như lần trước" còn bỏ dòng phụ đề. Nhờ vậy cả 3 trạng thái vừa một màn từ 664px trở lên (390×664 là iPhone 12–14 khi Safari hiện thanh công cụ).
- **Sân khấu** (web `components/intro/IntroStage.tsx` và `intro.css`; app `components/intro/IntroStage.tsx`, cùng nhịp):
  - Hai nhân vật chibi mặc trang phục của thiết lập gần nhất (`settings.outfits`) và luôn mặc đủ đồ. Hai người đứng hai bên bộ bài, dưới vầng sáng ấm, có vệt sáng dưới chân và 3 lá mờ trôi chậm phía sau.
  - Vòng 9 giây: một lá bật lên, lật thành Sự thật và bay về người bên trái; Tim Hồng nhích lên, tim bay ra. Rồi lá Thử thách bay về người bên phải. Cuối vòng mọi thứ trở về như đầu nên lặp không giật.
  - Nhân vật đung đưa, thở và chớp mắt. Khi màn hiện, hai người nhún vào một lần.
  - Sân khấu dừng khi có bảng che (lời chào, luật, nhật ký, tài khoản). Web dùng `overlayOpen`; app dừng cả khi màn khác ở phía trước. Lần nhún vào chờ tới khi màn hiện ra.
  - Giảm chuyển động: sân khấu đứng yên ở lúc lá Sự thật đang mở (24% vòng).
  - Chỉ transform và opacity chuyển động; chữ trong hình từ 12px. Sân khấu là hình trang trí nên trình đọc màn hình bỏ qua.
- **App (xoay ngang):** ô trái (44%) là sân khấu, tỉ lệ 1,32. Trên điện thoại (rộng dưới 1000) có thẻ "Chơi như lần trước" thì ô này còn 36%, để ô 18+ trong thẻ đủ chỗ. Ô phải là tiêu đề, phụ đề, điểm nhấn, nút hoặc thẻ, rồi Luật và Nhật ký. Thanh trên có Nhạc (khi app có nhạc) và Bộ sưu tập. Chân trang có dòng 18+, ẩn khi màn thấp. App chưa có tài khoản, nên `IntroScreen` vẫn nằm trong `NOT_YET_PORTED` của `sync-shared`.
- **Móc cho bot:** web `data-action="intro-start"`, `replay-card`, `replay-start`, `replay-change`, `journal`; app `testID` `intro-stage`, `intro-highlights`, `intro-adult`, cùng các tên cũ (`start`, `saved-game`, `resume`, `discard-saved`, `open-rules`, `journal`, `open-collection`).

### 3.2i. Bàn chơi gọn hơn: chữ ngắn, thẻ phép, bố cục điện thoại (01–02/12)
Chủ dự án báo bốn điều khi chơi trên web: chữ giải thích trong ván dài; lá cởi đồ dồn về cuối (xem 5.2); bố cục lúc chơi và lúc thiết lập thỉnh thoảng lỗi; phép bổ trợ khó thấy. Chủ dự án chọn: phép bổ trợ dạng **thẻ phép**; chỉ rút gọn chữ quanh lá (nội dung lá trong kho giữ nguyên); làm cả web và app.
- **Chữ trong ván** (`data/tableCopy.ts`, dùng chung với app):
  - Mỗi lời giải thích tối đa 2 câu, mỗi câu tối đa 12 từ (tên người tính 1 từ). Con số đặt trong chip (+2★, 8★) thay vì viết thành câu. `tableCopy.test.ts` kiểm các giới hạn này và câu nhắc quyền từ chối.
  - Gồm: 3 bước hướng dẫn trên bàn, lời mở của các lượt sự kiện, hộp phạt khi bỏ lượt, 3 hộp cởi/đổi đồ, đồng ý Bộ Tư thế, Chọn nhóm, Rút 2 chọn 1, lá cuối, Tạm dừng, viết lá cho nhau, phần kết.
  - Ví dụ: "Kèm theo: cởi 1 món đồ của Em" → "Kèm: cởi 1 món của Em"; lá úp "Lá bài đang úp để không ai đọc trước. Mở khi Anh đã sẵn sàng." → "Anh sẵn sàng thì mở."; hộp phạt dưới 20% → "Dưới 20% Tim, bỏ qua không phải cởi đồ. Muốn thì phạt một nụ hôn."
  - Câu nhắc quyền từ chối vẫn có ở mọi chỗ cần: "Luôn được từ chối, đổi cách khác hoặc dừng."
  - Thông báo khi hoàn thành lá (`completedToastText`): "+9% Tim · +4★ cho Anh", lá nhân đôi "+18% Tim ×2 · …" (trước: "+9% thân mật · +4★ cho Anh · gồm +3% bỏ đồ", trên app dài tới 3 dòng).
- **Thẻ phép** (web `components/game/SpellTiles.tsx` + `game-table.css`; app `components/game/SpellTiles.tsx`, hiệu ứng bằng Reanimated). Giá không đổi (`utils/rewards.ts`):

  | Thẻ | Giá | Ví trả | Màu |
  |---|---|---|---|
  | Lá nhẹ hơn | miễn phí, mỗi người 1 lần mỗi ván | — | xanh lá |
  | Đổi lá | 8★ | người đang chơi | tím |
  | Tăng khó {tên} | 10★ | người đang chơi | cam |
  | Rút 2 chọn 1 | 12★ | ví chung | tím nhạt |
  | Chọn nhóm | 15★ | ví chung | vàng champagne |
  | Đổi lá (Bộ Tư thế) | 8★ | ví chung | tím |
  | Lật 2 lá / Lật cả 3 lá (lá cuối) | 10★ / 20★ | ví chung | vàng / tím nhạt |

  - Mỗi thẻ: icon trong vòng sáng theo màu, tên, huy hiệu giá (thẻ miễn phí không có huy hiệu) và một dòng dưới.
  - Dòng dưới: đủ sao thì là số dư ví ("Ví 12★", "Ví chung 30★"); thiếu thì thẻ mờ và ghi "Thiếu 5★"; đã dùng thì "Đã đổi lượt này" hoặc "Đã đặt cho lượt sau". Thẻ Tăng khó giờ luôn hiện, kể cả khi chưa đủ sao.
  - Đủ sao: một vệt sáng lướt qua thẻ mỗi 5,2 giây. Khi bấm: vòng sáng toả ra từ icon trong 0,6 giây. Chỉ transform và opacity chuyển động; web dừng khi có bảng che; giảm chuyển động thì đứng yên.
  - Ví ở ô người chơi hiện "+2★" khi nhận và "−8★" khi tiêu, trong 1,5 giây.
    - Web (03/12): nhãn tạm thế chỗ chữ "Ví sao", ngay cạnh số dư, nên không cần thêm chỗ. Trước đó nhãn nằm bên phải số dư và bị cắt ở điện thoại 390px và ở ô bên hẹp; bản đầu tiên cho nhãn bay lên, che chữ phía trên.
    - App: ô bên hẹp, nên nhãn tạm thế chỗ chữ "N lá" thay vì đè lên nó.
  - Kích thước: hàng thẻ cao 3rem, trên điện thoại 2,75rem (44px, vẫn đủ vùng chạm). Chữ từ 12px. Màn hẹp tới 420px icon nhỏ lại; tới 380px tên phép 12px, nên "Rút 2 chọn 1" và giá vừa khi hai thẻ đứng cạnh nhau ở 360px. Một thẻ đứng riêng rộng tới 17rem, nên tên 12 ký tự trong "Tăng khó …" không bị cắt.
  - Móc cho bot: web `data-action` = `lighter`, `reroll`, `boost`, `pair`, `family-open`, `flip-two`, `flip-three` (như trước), thêm `data-tone`, `data-ready`; app `testID` cùng tên.
- **Bố cục điện thoại (web)**:
  - Lá bài, nút chính và hàng thẻ phép luôn nằm trong màn, không phải cuộn. Đo bằng bot với tên 12 ký tự: lá cao 272px ở 360×640, 296px ở 390×664, 400px ở 390×844, 445px ở 412×915 (trước: 304 / 328 / 428 / 480px, và hàng thẻ nằm dưới mép màn 41–49px).
  - Công thức `--card-h`: điện thoại cao (trên 760px) `100svh − 29.375rem`, rộng tới 390px thì `100svh − 27.75rem` (hình nhân vật nhỏ hơn); điện thoại thấp `100svh − 23rem`. Tất cả trong khoảng 16rem–30rem.
  - Thanh đầu: thanh Độ nóng và chữ của nó chung một dòng, nên thanh đầu thấp hơn 20px. Dưới 480px, nút "⋯" bỏ chữ "Thêm" (vẫn đọc được tên nút) và tên người chơi cỡ 16px, nên tên dài có chỗ.
  - Ô người chơi trên điện thoại bỏ emoji trước tên, vì hình nhân vật đã ở ngay bên cạnh.
  - Lá hẹp (dưới 18,5rem): chip loại lá, mức độ và sao luôn một dòng. Dưới 15,5rem chip mức độ chỉ còn icon; trình đọc màn hình vẫn đọc tên. Trước đây ở 360×640 hàng chip rớt 3 dòng và che gần hết nội dung lá. App làm giống vậy theo bề rộng lá.
  - Khung sự kiện, khung nửa chặng và khung đồng ý Bộ Tư thế chừa 2,75rem phía trên cho dải thông báo ("+4% · Hoàn tác"). Riêng điện thoại thấp thì không chừa, để nút chính của khung vẫn trong màn; khi đó dải thông báo dời lên dòng cuối của hai ô người chơi thay vì đè tiêu đề khung.
  - Lá hẹp dưới 15,5rem: đồng hồ giữ "+15s" và nút dừng, bỏ "+30s", để số giây không nằm dưới nút. App làm theo bề rộng lá (dưới 248px); lá dưới 280px bỏ chữ "Thời gian" như web.
  - Thiết lập: ô tên đang gõ có `scroll-margin-bottom: 6.5rem`, nên khi bàn phím thu nhỏ cửa sổ, ô được cuộn lên trên nút "Tiếp". Dưới 380px, thanh bước bỏ lề ngang của nút và khép chữ một chút, nên "Người chơi" không còn bị cắt thành "Người c…".
  - Rút 2 chọn 1 trên điện thoại: hai lá xếp dọc trong đúng chỗ của lá bài và hàng nút, không có tranh (chip vẫn ghi loại lá). Chữ dài cuộn trong lá, nút "Chọn lá này" luôn ở chân lá, và trang không phải cuộn (từ 19/12; trước đây lá thứ hai nằm dưới mép màn, trang dài thêm 144–277px).
  - Điện thoại rất thấp (cao tới 700px): các khung bỏ con dấu trang trí ở đầu (lúc khung mở, dải thông báo cũng che chỗ đó), lựa chọn nhịp thấp 3,5rem, Rút 2 chọn 1 bỏ icon loại lá (chip đã ghi; hình minh hoạ riêng thì giữ), kết quả Đoán ý nhau xếp sát hơn. Nhờ vậy ở 360×640 dòng "Nghe 'Dừng' là dừng ngay.", cả 3 lựa chọn nhịp, nút "Chọn lá này" của lá đầu và nút "Chơi tiếp" sau Đoán ý nằm trong màn (trước: thò dưới mép 3–47px).
  - Dải thông báo: thông báo cũ mờ đi ngay tại chỗ thông báo mới (hai thông báo chung một ô lưới). Trước đây thông báo cũ còn chiếm chỗ trong lúc mờ, đẩy thông báo mới thành cột hẹp ở mép phải. Dưới 480px, "Lá mới" chỉ còn icon (trình đọc màn hình vẫn đọc), nên thông báo tối đa 2 dòng thay vì 3.
  - Chip "+N%" ở thanh đầu (web) có nền đặc và viền cùng màu thanh đầu: trên điện thoại chip che gọn đuôi dòng gợi ý trong 1,6 giây, không lẫn vào chữ. App đặt chip ngay trong dòng nên không đè.
  - Pháo giấy vẽ dưới bàn chơi, nên bay quanh lá và khung chứ không đè chữ. Web dùng canvas riêng `confetti-layer` (z-index 5, dưới `.game-root`); app vẽ `ConfettiHost` trước các phần khác của bàn.
  - Chip "Bịt mắt lá kế" và "×2 lá kế" thay chỗ dòng gợi ý ở thanh đầu khi không có Luật tạm thời, nên gợi ý không còn bị cắt giữa chừng.
  - Biến tấu trên điện thoại: Luật tạm thời ở thanh đầu hiện đủ, tối đa 2 dòng. Trong lúc có luật, chữ "Tim Hồng" nhường chỗ (tim và thanh vẫn còn); dưới 480px chip "còn 3 lượt" thành "3 lượt". Hai dòng cao 14px, bằng đúng dòng có số %, nên thanh đầu không cao thêm và lá không xê dịch khi luật bắt đầu hay hết. Đo cả 15 luật ở 360×640 và 390×844: đều đọc đủ (trước đây một dòng cắt còn "Luật: Trước m…"). Danh sách lá đã viết cho nhau cũng hiện tới 2 dòng mỗi lá (web và app), thay vì cắt sau một dòng.
  - App: chữ 11px ở thanh đầu, chip của Rút 2 chọn 1, chip Tăng khó và chữ "Giữ…" ở lá cuối lên 12px.

### 3.2j. Khuôn thẻ: một khung cho mọi lá (02/12)
Chủ dự án muốn mọi thẻ cùng kích thước trong Bộ sưu tập và lúc chơi, ảnh to như nhau và nhìn rõ. Trước đây cỡ ảnh nhân với nhiều hệ số (chỉnh tay 0,5–1,8, độ dài chữ, co khi chữ dài), nên trên cùng một màn ảnh rộng từ 44 đến 140px; Bộ sưu tập dùng cỡ riêng; app chữ 8–11px và lưới không có ảnh.
- **Một khuôn chung** cho lá trên bàn, ô lưới và cửa sổ chi tiết của Bộ sưu tập, ô xem trước trong trình sửa lá. Web `components/CardFace.tsx`, app `src/components/CardFace.tsx`; số đo chung ở `utils/cardFace.ts` (đồng bộ sang app). Bỏ `cardDensity.ts` ở cả hai bên.
- **Khung 11:15** ở mọi nơi. Mọi kích thước bên trong cho lá cao 480px và co theo chiều cao lá thật (web `100cqh / 480`, app `height / 480`).
- **Ô ảnh co theo chữ** (03/12, chủ dự án chọn sau khi thấy lá chữ ngắn còn nhiều chỗ trống):
  - Ô ảnh rộng hết lòng thẻ.
  - Chữ lấy đúng chỗ nó cần, ô ảnh lấy phần còn lại, trong một khoảng theo chiều cao lá (`getCardArtRange`).
  - Khi ô ảnh đã lớn nhất mà vẫn dư chỗ, chỗ dư chia đều trên ảnh và dưới chữ, nên ảnh và chữ luôn đứng sát nhau ở giữa thẻ.

  | Lá | Ô ảnh nhỏ nhất | Ô ảnh lớn nhất |
  |---|---|---|
  | Trên bàn hoặc cửa sổ chi tiết, cao từ 400px | 30% | 60% |
  | Cao 340–399px | 26% | 55% |
  | Thấp dưới 340px | 20% | 50% |
  | Lưới Bộ sưu tập | 34% | 58% |

  - Web làm bằng CSS: `.card-art` co giãn trong thân lá (`flex: 1 1 0`, `min-height`/`max-height` theo bảng, ngưỡng bằng container query 25rem và 21,25rem). Ảnh, icon và huy hiệu vẽ theo cỡ đo thật của ô (`ResizeObserver` đặt `--art-box-w`/`--art-box-h`).
  - App đo ô bằng `onLayout` rồi đặt ảnh bằng `placeCardArt`.
  - Ngưỡng 340px do chủ dự án chọn ngày 02/12 (trước là 320px), để điện thoại xoay ngang (lá 332px) ít phải cuộn chữ.
  - Trước 03/12, ô ảnh cố định ở 40% (34% dưới 400px, 24% dưới 340px). Lá chữ ngắn khi đó trống khoảng 75px giữa icon và chữ ở 1366×768.
  - **Đo lại bằng bot sau khi đổi** (03/12, web build local, 20 lá trên bàn: 11 lá chữ ngắn, 7 lá vừa, 2 lá dài, có lá `g-d-11` trong ảnh chủ dự án gửi). Tỉ lệ ô ảnh tính theo chiều cao lá.

    | Màn hình | Lá trên bàn | Ô ảnh, lá chữ ngắn | Ô ảnh, lá chữ dài | Lá phải cuộn chữ |
    |---|---|---|---|---|
    | 1920×1080 | 440×600 | 52–60% | 42% | 0/20 |
    | 1366×768 | 400×545 | 51–60% | 41% | 0/20 |
    | 768×1024 | 352×480 | 48–59% | 39% | 0/20 |
    | 390×844 | 293×400 | 45–54% | 34% | 0/20 |
    | 390×664 | 217×296 | 29–49% | 20% | 6/20 |
    | 360×640 | 199×272 | 20–47% | 20% | 9/20 |
    | 844×390 | 352×480, cao hơn cửa sổ (xem dưới) | 48–59% | 39% | 0/20 |

    - Icon nét cao đúng 75% ô và huy hiệu đúng 55% ở mọi cỡ. Chữ nhỏ nhất 12px, không chữ nào tràn ra ngoài lá, không lỗi console.
    - Ở 1366×768, lá `g-d-11` có ô ảnh 346×276 (51% lá) và icon cao khoảng 207px. Trước đó icon chỉ khoảng 70px, trong ô 135px.
    - Lá chữ ngắn nhất còn dư tối đa khoảng 40px ở 1920×1080 và 31px ở 390×844, vì ô ảnh đã ở mức lớn nhất. Chỗ dư chia đều trên ảnh và dưới chữ.
    - Khoảng 40–58px giữa ảnh và chữ chỉ có ở lá kèm cởi đồ: đó là chip "Cởi…" nằm giữa ảnh và chữ.
    - Lá thấp dưới 340px: lá chữ vừa và dài vẫn phải cuộn như trước 03/12, với ô ảnh ở mức nhỏ nhất 20%.
    - Web ở 844×390 (điện thoại xoay ngang): lá giữ cỡ 352×480 như máy tính bảng, cao hơn cửa sổ, nên phải cuộn trang mới thấy đáy lá và các nút. Lỗi này có từ trước 03/12: `game-table.css` không đặt chiều cao lá cho bề rộng 768–1023px. App không bị (lá 243×332 ở 844×390).
- **Vẽ trong ô ảnh**:
  - Ảnh tải lên và hình minh hoạ cặp đôi: chỉ phần có nét vẽ được phóng lấp 94% ô theo chiều bị giới hạn, đặt giữa, không méo. Khung cắt của từng ảnh tính sẵn trong `data/cardArtBoxes.ts` (`scripts/build-card-art-boxes.ts`); file ảnh và dữ liệu cloud không đổi. Ảnh chưa có khung cắt vẽ nguyên file, chừa 3%.
  - Ảnh tải lên mới được cắt viền trong suốt ngay trong trình duyệt trước khi lưu (`cropToDrawing`), nên lấp ô như ảnh cũ.
  - Icon nét cao **75%** ô (`CARD_ICON_SHARE`, trước 58%) và không rộng quá 90% ô. Lá Tư thế chưa có ảnh hiện **biểu tượng nét của nhóm lá** (từ 17/12, mục 3.2l), cao 88% ô; chỉ lá Have Sex chưa có ảnh còn giữ huy hiệu ✦ vàng, cao **55%** ô (`CARD_EMBLEM_SHARE`, trước 42%). Danh sách lá thiếu ảnh ở mục 9.4.
- **Chữ** theo độ dài nội dung + gợi ý (`getCardTextStep`), cỡ trên lá 480px:

  | Độ dài | Cỡ chữ | Dãn dòng |
  |---|---|---|
  | ≤ 70 ký tự | 20px | 1,45 |
  | 71–150 | 17px | 1,45 |
  | 151–260 | 14,5px | 1,38 |
  | > 260 | 13px | 1,38 |

  Gợi ý bằng 0,8 lần cỡ chữ chính, nghiêng. Không chữ nào dưới 12px, kể cả chip và dòng sao/người/giờ.
- **Chữ không vừa**: ô ảnh co về mức nhỏ nhất trước. Nếu vẫn chật, lá trên bàn và cửa sổ chi tiết co chữ tối đa còn 70% (vẫn không dưới 12px), rồi cuộn trong thân lá, có mũi tên "còn nữa" ở đáy (web `useCardContentFit`, app `useCardWordsFit`; app chỉ co chữ khi ô ảnh đã ở mức nhỏ nhất). Lưới Bộ sưu tập không cuộn: chữ dài mờ dần ở đáy (web, phần mờ nằm trên một dải trống nên chữ vừa thì không bị mờ) hoặc kết thúc bằng "…" (app); mở chi tiết để đọc trọn.
- **Chỉnh tay cỡ ảnh/chữ** (`appearance` của lá) không còn dùng để hiển thị; dữ liệu trên cloud giữ nguyên. Phần "Bố cục hiển thị" trong trình sửa lá thành ô xem trước khuôn chung.
- **Rút 2 chọn 1 và Chọn lá cuối** giữ bố cục riêng, nhưng ảnh vẽ cùng cách và cùng một ô trong màn đó: Rút 2 chọn 1 ô cao `clamp(3.25rem, 11svh, 5.5rem)`, rộng gấp 1,6; lá cuối ô cao 44% lá, rộng hết lá.
- **App**: Bộ sưu tập chia cột theo bề rộng lưới (ô rộng ít nhất 170, khung 11:15, lá khoá cùng cỡ). Cửa sổ chi tiết lớn nhất cửa sổ cho phép, tối đa 352×480 như web, nút đóng ở góc lá. Nút tim là nút riêng nằm cạnh nút mở lá (không lồng trong nó). Chữ "Truth or Dare / Cặp đôi" ở mặt sau lá từ 12px như web (trước: 10px trên lá thấp).
- **Đo bằng bot** (web, server local, cả 290 lá trong lưới, 94 lá trong cửa sổ chi tiết, 26 lá dài hoặc có hẹn giờ trên bàn), ở 1920×1080, 1366×768, 768×1024, 430×932, 390×844, 390×664, 360×640:
  - Mọi thẻ cùng kích thước và mọi ô ảnh cùng kích thước trong mỗi chỗ; hình đã cắt viền lấp đúng 94% ô; chữ nhỏ nhất 12px; không chữ nào tràn ra ngoài.
  - Cỡ thật: lá trên bàn 440×600 (ô ảnh 381×238) ở 1920×1080, 400×545 ở 1366×768, 293×400 ở 390×844, 199×272 (ô ảnh 171×64) ở 360×640. Lưới 250×341 ở 1366×768, 171×233 ở 390×844. Cửa sổ chi tiết 352×480, 328×447 ở 360×640.
  - Lá phải cuộn chữ trên bàn (trong 26 lá dài nhất): 2 ở máy tính, 11–12 ở máy tính bảng và điện thoại cao, 17–21 ở điện thoại thấp; cửa sổ chi tiết chỉ 7 lá Tư thế ở 360×640.
  - Sau khi đổi ngưỡng thành 340px: ở 390×700 lá 243×332 có ô ảnh 209×79 (24%, trước là 34%); 390×844 và 390×664 không đổi.
- **Đo bằng bot trên app** (Metro web, bộ bài có sẵn 117 lá, 13 lá trong cửa sổ chi tiết, các lá rút được trong một ván):
  - 1024×768: lưới 206×281 (ô ảnh 176×112), chi tiết 352×480 (304×192), lá trên bàn 510×695 (454×278, chữ 24,6–29px); không lá nào phải cuộn.
  - 844×390: lưới 218×297 (187×119), chi tiết 257×350 (221×119), lá trên bàn 243×332 (215×80, ô 24%).
  - Ở cả hai cỡ: mọi thẻ và mọi ô ảnh cùng kích thước, chữ nhỏ nhất 12px, không chữ nào bị cắt, không lỗi console.
  - Lá trên bàn ở 844×390 cao 332px. Với ô ảnh 34% (113px), 9/16 lá phải cuộn chữ, phần lớn là lá có dải "Kèm: cởi…" và đồng hồ (chỉ còn chừng 2,5 dòng). Với ngưỡng 340px (ô 24%, 80px): 0/16 lá phải cuộn.

### 3.2k. Ít chữ hơn (03/12)
Chủ dự án muốn lời chào chỉ còn vài từ khoá, và chữ ở trang chủ, Thiết lập và bàn chơi ngắn lại mà không mất ý. Chữ dùng chung nằm ở `data/welcomeGuide.ts`, `data/gameOptions.ts` và `data/setupGuide.ts` (app nhận qua đồng bộ). Chữ riêng của từng màn được sửa ở cả web và app.
- **Lời chào:** chỉ còn tiêu đề và chip từ khoá (xem 3.2d).
- **Thiết lập**, ví dụ:

  | Chỗ | Trước | Sau |
  |---|---|---|
  | Đồng ý 18+ | Cả hai đều là người trưởng thành, tự nguyện tham gia và đã thống nhất giới hạn cũng như từ dừng. | Cả hai trên 18 tuổi, tự nguyện chơi, đã thống nhất giới hạn và từ dừng. |
  | Từ dừng | Từ dừng: một từ hai bạn hẹn trước, nói ra là dừng ngay, không cần giải thích. Chưa có thì dùng "Đèn đỏ". | Từ dừng: nói ra là dừng ngay, khỏi giải thích. Chưa có thì dùng "Đèn đỏ". |
  | Gửi số liệu ẩn danh | Sau mỗi ván chỉ gửi số đếm: ván dài bao lâu, lá nào được làm, bỏ qua hay đổi. Không có tên, tài khoản hay nội dung lá. | Chỉ gửi số đếm theo từng lá. Không tên, tài khoản hay nội dung lá. |
  | Phạt khi bỏ lá | Hỏi cởi 1 món khi bỏ lá · Từ 20% Tim Hồng: chọn không phạt hoặc cởi 1 món | Phạt khi bỏ lá · Từ 20% Tim Hồng: không phạt hoặc cởi 1 món |
  | Che lá | Lá bài úp cho tới khi bấm "Xem nội dung", người kia không đọc trộm được. | Lá úp tới khi bấm "Xem nội dung". |

  Các dòng Ẩn nhanh, sao khi làm xong lá, mức độ và Bộ Tư thế, cùng bốn câu báo lỗi (tên trống, tên trùng, bỏ hết mức, chỉ còn Have Sex) cũng được rút gọn như vậy.
- **Trang chủ:** "Vào bàn là thay ván đang lưu." và "Xóa ván khỏi máy. Lá đã mở vẫn giữ." (app chỉ có câu sau).
- **Bàn chơi:**
  - 7 thông báo ngắn lại, ví dụ "dùng 8★ đổi lá." và "Tim Hồng đầy. Rút tiếp để cởi nốt rồi mở Bộ Tư thế.".
  - Hộp kết ván: "Trọn hành trình! Lá cuối chỉ là gợi ý, tùy hai bạn." và "Hết lá hợp với ván này. Ôm nhau một cái nhé.".
  - Hộp thoát ván: "Tim Hồng, sao và trang phục của ván sẽ mất. Lá đã mở vẫn giữ.".
- **Ý an toàn giữ nguyên:**
  - Câu đồng ý vẫn nói đủ: trên 18 tuổi, tự nguyện, đã thống nhất giới hạn và từ dừng.
  - Câu nhắc quyền từ chối không đổi.
  - Dòng số liệu vẫn nói rõ những gì không bao giờ gửi đi.
- **Test** (`setupGuide.test.ts`):
  - tiêu đề tối đa 5 từ;
  - dòng giải thích tối đa 10 từ;
  - ba câu an toàn (đồng ý, từ dừng, số liệu) tối đa 16 từ, và mỗi câu còn đủ ý chính.

### 3.3. Quy ước nhận diện UI & Thang sao liên tục (`1★ – 10★`)
- **Thanh Tim Hồng (`Standard`)**: Giữ duy nhất tông hồng pastel (`#f9a8d4 → #fecdd3`), chỉ thay đổi mức fill/glow/pulse theo %; phân tách rõ `💗 = Intimacy Progress` và `⭐ = Card Intensity`.
- **Màu ba cấp độ** (một bảng dùng chung cho huy hiệu, mặt lá, Thiết lập, Luật): Nhẹ nhàng hồng, Thân mật vàng, Nồng nhiệt đỏ rượu. Xanh chỉ dành cho **Sự thật**.
- **Bố cục bàn chơi**: chiều cao lá tính theo cửa sổ (`game-table.css`, `--card-h`), nên từ 1366×650 trở lên nút chính luôn nằm trong màn hình và lá không xê dịch giữa các trạng thái. Chữ nhỏ nhất 12px; lá ngắn tự phóng chữ. Cửa sổ từ 2200×1150 trở lên phóng toàn bộ giao diện 125% để dễ đọc từ xa.
  - Điện thoại thấp (rộng dưới 768px, cao tới 760px, như 375×667 hay 390×664): thanh đầu gọn hơn, hình nhân vật nhỏ lại, và lá cao `100svh − 23rem` (từ 16rem đến 30rem). Nút chính và hàng thẻ phép đều nằm trong màn (xem 3.2i). Khung sự kiện và khung mở Bộ Tư thế cũng bớt lề, nên nút "Chơi tiếp" và "Cả hai đồng ý" không lọt dưới mép.
  - **Điện thoại xoay ngang** và cửa sổ thấp (rộng từ 640px, cao tới 540px, như 844×390, 740×360, 667×375 hay 932×430; thêm 03/12):
    - Trước đây 844×390 rơi vào bố cục máy tính bảng (lá cao 480px), còn 740×360 rơi vào bố cục điện thoại dọc. Cả hai phải cuộn trang mới thấy nút. Hẹp hơn 640px thì vẫn dùng bố cục điện thoại dọc.
    - Giờ bàn chơi nằm trên một hàng như app: hình người · lá · cột nút · hình người. Thanh đầu một dòng, cao 3,25rem.
    - Lá cao `100svh − 1,65rem − 3,25rem − 0,5rem − 2px`, trong khoảng 13rem–30rem: 302px ở 844×390, 272px ở 740×360. Lề dưới rộng hơn lề trên, vì các lớp của bộ bài thò xuống dưới lá tới 18px.
    - Cột nút nằm bên phải lá, rộng `26vw` (10,5rem–16rem). Nút chính ở trên cùng, rồi nút còn lại, rồi thẻ phép.
    - Phần trên cột nút chừa 2,75rem cho dải thông báo. Dải này nổi trên cột nút và hình người bên phải, nên không che nút ♡ và ⋯ của lá. Thông báo dài đưa "Lá mới" và "Hoàn tác" xuống dòng thứ hai, thay vì ép chữ thành cột hẹp.
    - Các khung (sự kiện, quà, vòng quay, nửa chặng, đồng ý Bộ Tư thế, lá cuối) trải ngang cả lá lẫn cột nút.
      - Khung cao hơn màn thì cuộn bên trong, và nút chính đứng yên ở chân khung, như chân khung của app.
      - Đoán ý nhau xếp hai câu trả lời cạnh nhau. Vòng quay nằm bên trái chữ và nút.
      - Lá cuối bỏ dòng "Lá cuối · Have Sex" (tiêu đề đã nói) và có lá nhỏ hơn.
    - Rút 2 chọn 1 đặt hai lá cạnh nhau. Chọn Sự thật hay Thử thách nằm gọn trên lá.
    - Ô người chơi hẹp dưới 7,4rem (màn rộng tới khoảng 900px): chỉ còn ví, như điện thoại dọc, với chữ "Ví sao" nằm trên số.
    - Thanh đầu: chữ "Độ nóng" nằm dưới thanh nấc như trên máy tính, và nút "⋯" bỏ chữ "Thêm". Nhờ vậy chữ "Tim Hồng" và số % không còn đè nhau ở 667px. Menu "⋯" và bảng tỉ lệ cuộn được, thay vì tràn khỏi màn.
    - Hướng dẫn lần đầu (`TableGuide.tsx`): khi trên và dưới nút không đủ chỗ, khung hướng dẫn đứng bên cạnh nút. Trước đây ở 844×390 khung bị đẩy lên quá mép trên 47px.
- **Thang sao liên tục không reset**:
  - **Standard (`1★–5★`)**: `1★` Khởi động → `2★` Flirt nhẹ → `3★` Thân mật → `4★` Nóng → `5★` Passionate cuối Standard.
  - **Position (`6★–10★`)**: `6★` Dạo đầu Tư thế → `7★` Kích thích sâu → `8★` Nồng nhiệt → `9★` Kỹ thuật cao → `10★` Tuyệt đỉnh / Finale.
- **Standard Extension**: Nếu Tim Hồng chạm `100%` nhưng ít nhất một người vẫn còn đồ, ván chơi tiếp tục ở mốc `100%`, mỗi lá Dare kế tiếp mang yêu cầu cởi nốt (dải **"Kèm theo: …"**) cho tới khi **cả hai đã cởi hết (`empty`)**. Mô phỏng 600 ván: trung bình chỉ thêm **0,1 lượt** ở mốc 100%.
- **Thanh "Độ nóng"**: thay dải 7 con số bằng 5 nấc nhiệt; bấm **"Tỉ lệ"** để xem chi tiết. Bộ Tư thế có thang riêng màu tím (6★–10★); ở bước đồng thuận thang giữ mức 5. Khi một lượt rút bị bắt buộc là Dare để cởi đồ, bảng tỉ lệ hiển thị đúng tỉ lệ của lượt đó.

### 3.2l. Nhận diện lá và hiệu ứng (17/12)
Chủ dự án yêu cầu đánh giá hiệu ứng và thiết kế ngày 17/12, và chọn các phương án dưới đây. Web và app giống nhau. Nét vẽ dùng chung nằm ở `data/cardMarks.ts`, đồng bộ sang app.
- **Lá Tư thế chưa có ảnh** hiện một biểu tượng nét màu vàng sâm panh theo nhóm lá (`positionGlyphFor`). Biểu tượng không vẽ người hay cơ thể:
  - Oral cùng lúc: dấu vô cực. Oral một người: trăng khuyết ôm ngôi sao. Hand: một điểm chạm và các vòng lan.
  - Nhóm tự đặt tên (Admin) chọn theo chữ trong tên: Massage → giọt dầu, "ôm" → trái tim hai nét, "nhịp đôi" → hai làn sóng, "nhịp" → nhịp tim, "kết nối sâu" / "kết nối" → hai vòng lồng nhau. Tên khác → chòm sao.
  - Have Sex giữ ✦ (các lá này có tranh riêng).
  - Trên web, nét tự vẽ ra trong khoảng 0,9 giây khi mở lá, rồi các ngôi sao nhỏ hiện lên. Trên app, biểu tượng phóng to dần. Ở chế độ giảm chuyển động thì không có hiệu ứng này.
- **Sự thật và Thử thách nhận ra ngay**:
  - Sau chữ có một hình rất mờ (10%, màu của cấp độ, nghiêng −12°, ở góc dưới phải): bong bóng lời nói cho Sự thật, ngọn lửa cho Thử thách.
  - Lá Sự thật có thêm một đường viền trong màu xanh, cách mép 6px.
  - Có trên lá ở bàn chơi và trong Bộ sưu tập. Lá Tư thế không có.
- **Vân sóng** của lá Thân mật và Nồng nhiệt đậm hơn khoảng gấp đôi (`CARD_WAVE_STYLE`). App trước đây không có vân sóng, nay có giống web.
- **Lúc cởi đồ** (`RemovalStage`): trên điện thoại (web dọc, và mọi màn của app), hình nhân từ bảng nhỏ phóng ra giữa màn trên nền tối. Món đồ rơi đi, dòng "Anh đã bỏ áo, còn 3 món." hiện ra, rồi hình nhân thu về. Cả cảnh khoảng 1,3 giây như trước (`TABLE_TIMING.spotlight + garmentOff`). Chạm vào là xong ngay. Hai người cùng cởi, hoặc đổi đồ, thì hiện cả hai hình. Màn máy tính giữ cách cũ: ánh sáng chiếu vào bảng bên cạnh. Ở chế độ giảm chuyển động thì bỏ qua cả cảnh, như trước.
- **Trang phục và hình đại diện mặc định**: áo thun mặc định của Anh chuyển sang xanh ngọc `#2A9D8F`, để hai hình nhân khác nhau ngay. Ván và trang phục đã lưu giữ nguyên màu của mình. Hình đại diện mặc định là 🐻 và 🐰, thay cho 👨‍💼 và 👩‍💼. Hai hình cũ không còn trong danh sách chọn; bản lưu có hai hình đó được đổi sang hình mặc định mới (`hydratePlayer`).
- **Thông báo trên điện thoại dọc**: dòng báo nằm ở khe dưới hai bảng nhân vật, chân dòng chỉ chạm mép trên của bộ bài 0,5rem, chữ 13px. Dòng dài thì cao dần lên phía bảng nhân vật. Trước đây nó che khoảng 40px đầu bộ bài. Trên khung sự kiện, dòng báo giữ chỗ cũ.
- **Vừa màn điện thoại (19/12, web)**. Bot đo ở 390×844 và 360×800: trang không còn dài hơn cửa sổ ở trạng thái nào (trước: Rút 2 chọn 1 144–277px, vòng quay 9–38px, nửa chặng 46px, sự kiện 17px, đồng ý Bộ Tư thế 7px).
  - Rút 2 chọn 1: xem mục 3.2 (điện thoại).
  - Vòng quay: "Bỏ qua" và "Quay" chung một hàng (như app). Vòng quay nhỏ lại theo chỗ còn lại: `min(15rem, 62vw, chỗ của lá và nút − 17,5rem)`, nên dòng kết quả và "Xong" vẫn trong màn.
  - Rộng tới 390px: các khung có lề 0,9rem, con dấu 2,75rem, lựa chọn nhịp cao 3,6rem, kết quả Đoán ý nhau xếp sát như điện thoại thấp.
  - Dòng "Lượt 20 · 🔥 12" ở thanh đầu luôn một dòng (web và app). Ở 360px nó từng xuống dòng và đẩy lá bài xuống 8px.
  - App: biểu tượng Tư thế vẽ trong khung sát hình hơn (`GLYPH_CROP`, phần giữa 59/64 của ô), nên to hơn khoảng 8% trên lá có chữ dài.
  - Bot (`smoke-game.mjs`) giờ ghi trang dài thêm bao nhiêu ở từng trạng thái (`page +Npx`), chụp `problem-<trạng thái>.png` khi có, và gọi lúc hai lá đã mở là `pair-cards`.

---

## 4. Giai Đoạn 1: Hành Trình Tim Hồng (`standard`, 0% → 100%)

### 4.1. Bảng trọng số theo mốc Thân mật (`DEFAULT_PROGRESSION_CONFIG`)
Mỗi lá Standard có độ khó `1★ – 5★` (nếu thiếu metadata: `gentle truth = 1★`, `gentle dare = 2★`, `intimate = 3★`, `passionate = 4★`).

| Mốc Thân mật | Truth | Dare | 1★ | 2★ | 3★ | 4★ | 5★ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **0 – 19%** | 65% | 35% | 70% | 25% | 5% | 0% | 0% |
| **20 – 39%** | 55% | 45% | 45% | 35% | 15% | 5% | 0% |
| **40 – 59%** | 45% | 55% | 20% | 30% | 30% | 15% | 5% |
| **60 – 79%** | 35% | 65% | 10% | 15% | 30% | 30% | 15% |
| **80 – 99%** | 25% | 75% | 5% | 10% | 20% | 35% | 30% |

### 4.2. Điểm cộng Thân mật (`starGains` & `cardRemovalBonus`)
- **Điểm cơ bản theo sao**: `1★ = +3%`, `2★ = +4%`, `3★ = +5%`, `4★ = +6%`, `5★ = +7%` (một hành trình chuẩn kéo dài khoảng **20–24 lá hoàn thành**; từng lá có thể override qua `progression.intimacyGain`).
- **Thưởng cởi đồ từ lá bài (`cardRemovalBonus`)**:
  - Mặc định trong mã nguồn (`DEFAULT_PROGRESSION_CONFIG`): **`+3%`** (trước đây `+8%`, làm ván ngắn lại khoảng 5 lá).
  - Cấu hình trên cloud (staging r402, đọc ngày 03/12) trùng hệ số mặc định trong code, kể cả `cardRemovalBonus` = `3`. Ghi chú cũ "cloud +2%" không còn đúng.
  - Lưu ý: cởi đồ do **luật phạt (`penalty`)** hoặc **chuẩn bị trước Tư thế (`preparation`)** **không** nhận bonus này.
- **Nhịp ván (mô phỏng 600 ván với bộ bài staging 29/11/2026, 290 lá; giả định bỏ qua 8% lá, nhận 85% sự kiện, 45% câu "Đoán ý" trùng, tiêu sao vừa phải)**:
  - **69 phút** nếu hai người theo nhịp riêng (p10–p90: 65–73; bản 26/11 với bộ bài cũ: 66), **62 phút** nếu làm đúng giờ gợi ý của lá Tư thế. Phần khép ván (nghỉ, khoảnh khắc, lời nhắn) nằm ngoài các số này, khoảng 3–4 phút. Ván **Ngắn** và hỏi nhịp: xem 4.2c.
  - ~20 lượt rút Tim Hồng (p10–p90: 18–23) + ~10 lượt Tư thế + màn chọn Have Sex; 100% ván vào được Tư thế, 0 ván kẹt, không lặp lá trong ván.
  - Sự kiện và "Lá nhẹ hơn" gần như không đụng nhịp cởi đồ: món đầu ở ~27% Tim Hồng (trung vị, như trước), cả hai còn nội y ở 71% (trước 70%), thêm 0,1 lượt ở mốc 100%.
  - Vào Bộ Tư thế với ~45★ trong ví chung, cuối ván còn ~7★ (trước đây ~44★ không có chỗ tiêu).

### 4.2b. Lượt sự kiện ở 25 / 50 / 75% (`gameEvents.ts`)
Mỗi ván chơi mỗi loại một lần, thứ tự xáo từ đầu ván ("Nhân đôi" không rơi vào mốc 75%, vì từ đó Tim Hồng sẽ đầy trước khi lịch cởi đồ xong); hiện ra **trước lượt rút** đầu tiên sau khi qua mốc, "Bỏ qua" không bị phạt. Vượt hai mốc cùng lúc chỉ mời sự kiện của mốc sau.
- **Đoán ý nhau (`match`)**: 2 câu hỏi theo độ nóng của mốc (`eventQuestions.ts`, 24 câu), mỗi người bí mật chọn trên cùng máy; mỗi câu trùng **+2★ cho cả hai** (`event_stars`).
- **Đổi vai (`swap`)**: người kia xem hai lá rút theo đúng tỉ lệ của lượt (kể cả luật buộc Dare khi đến hẹn cởi đồ) và chọn lá người tới lượt sẽ làm; lá được chọn nằm úp. Chỉ lá được chọn tính là đã rút.
- **Nhân đôi (`double`)**: lá **hoàn thành** kế tiếp cho gấp đôi % Tim Hồng (kể cả điểm cởi đồ). Bỏ qua lá thì quyền vẫn còn.
- Sự kiện không đổi tỉ lệ rút và lịch cởi đồ.

### 4.2c. Độ dài ván, giới hạn của hai bạn và hỏi nhịp ở 50%
Ba lựa chọn của cặp đôi. Mặc định chơi đúng như cũ (Vừa, không giới hạn, chưa hỏi nhịp). Chữ hiển thị nằm chung ở `data/gameOptions.ts` (web và app đọc cùng file).
- **Lưu ở đâu**: `GameSettings.gameLength` (`'standard' | 'short'`), `GameSettings.limits` (`excludedPositionFamilies`, `keepUnderwear`), câu trả lời nhịp ở `TableSnapshot.pace`. Ván và cài đặt lưu trước đây vẫn đọc được: thiếu trường nào thì dùng mặc định (`hydrateGameSettings`, `hydrateGameLimits`, `hydrateGameSession`).
- **Hệ số điểm (`getGainScale(length, pace, deck)`)**, nhân vào % mỗi lá rồi làm tròn (điểm cởi đồ cũng nhân), áp lên cấu hình đang chạy nên không phải sửa cloud:

| | Tim Hồng | Bộ Tư thế |
| :--- | :---: | :---: |
| Vừa (mặc định) | ×1 | ×1 |
| Ngắn | ×1,35 | ×2,5 |
| Sau "Chậm lại" | ×0,85 | ×0,85 |
| Sau "Nóng hơn" | ×1 (lá nóng hơn đã cho nhiều % hơn) | ×1,25 |

- **Hỏi nhịp (`isPaceCheckDue`)**: một lần mỗi ván, khi Tim Hồng ≥ 50% (và < 100%), sau lượt sự kiện của mốc nếu đang chờ, trước lượt rút kế tiếp. Ba nút "Chậm lại / Giữ nhịp / Nóng hơn", "Giữ nhịp" là nút chính. Ván lưu từ trước khi có câu hỏi sẽ được hỏi ở lượt rút kế tiếp. "Nóng hơn" lấy trọng số sao của dải Tim Hồng kế trên, "Chậm lại" của dải kế dưới (`PACE_BAND_SHIFT`, `bandShift` trong lựa chọn rút bài); trần sao theo trang phục giữ nguyên.
- **Lịch cởi đồ theo độ dài và nhịp**: lịch tính trên đồng hồ lá của ván (`buildCardClock` với `getGainScale` và `getPaceBandShift`), nên ván Ngắn tự có ít lá hơn (xem 5.2). Đổi nhịp ở mốc 50% thì các món chưa tới hẹn được tính lại trên đồng hồ mới (`retimeClothingSchedule`).
- **Giữ đồ lót**: `createOutfitState(…, { keepUnderwear })` chuyển áo lót và quần lót sang `keptGarments` (ra khỏi `initial` và `equippedGarments`), nên lá bài, luật phạt, đổi đồ và lịch cởi không bao giờ chạm tới. Hình nhân vật vẫn vẽ chúng (`getWornGarmentMap`). Người chỉ còn đồ lót giữ lại tính là `empty`: trần 5★, mở được Bộ Tư thế; ô trạng thái ghi "Giữ đồ lót".
- **Bỏ nhóm tư thế**: `withoutExcludedPositionFamilies` lọc bộ bài một lần ở bàn chơi, nên lượt rút, bảng tỉ lệ, Chọn nhóm, Rút 2 chọn 1 và màn chọn lá cuối đều không thấy nhóm đã bỏ. Bỏ được Oral cùng nhau, Oral, Hand, Tư thế khác; **Have Sex luôn có**. Nếu bộ chỉ còn Have Sex thì vào Bộ Tư thế là mở màn chọn lá cuối ngay.
- **Mô phỏng 600 ván mỗi dòng (bộ bài staging 29/11, cùng giả định ở 4.2)**: 100% ván vào Bộ Tư thế và tới màn chọn Have Sex, 0 ván kẹt, không lặp lá ở mọi dòng.

| Ván | Phút (p10–p90) | Lá Tim Hồng hoàn thành | Lá Tư thế | Cởi hết trước 100% |
| :--- | :---: | :---: | :---: | :---: |
| Vừa | 69 (65–73) | 19 | 10,4 | 87–90% |
| Vừa · Chậm lại | 77 (73–82) | 21 | 12,2 | 98% |
| Vừa · Nóng hơn | 63 (59–67) | 19 | 8,4 | 87% |
| Ngắn | 41 (37–44) | 13 | 4,3 | 93% |
| Ngắn · Chậm lại | 45 (42–49) | 14 | 5,2 | 99% |
| Ngắn · Nóng hơn | 40 (36–43) | 13 | 4,0 | 91% |
| Vừa · Giữ đồ lót | 70 (65–73) | 20 | 10,4 | 100% |
| Ngắn · Giữ đồ lót | 41 (38–45) | 14 | 4,3 | 100% |
| Vừa · bỏ Oral cùng nhau | 69 (64–73) | 19 | 10,3 | 89% |
| Vừa · chỉ giữ Have Sex | 37 (34–40) | 19 | 0 (chọn lá cuối ngay) | 89% |

  - **Đánh đổi của ván Ngắn**: chỉ khoảng 13 lá Tim Hồng cho 7 món đồ, nên sau 20% gần như lá Thử thách nào cũng kèm cởi 1 món. Tỉ lệ lá Sự thật theo dải 20–39 / 40–59 / 60–79 / 80–99% là **18 / 7 / 4 / 10%** (ván Vừa: 46 / 37 / 31 / 16%). Món đầu tiên cởi ở khoảng 21% (Vừa: 28%).
  - "Cởi hết trước 100%" = tỉ lệ ván không cần lượt kéo dài ở mốc 100%. Ván Vừa dao động 86–90% giữa các lần chạy.

### 4.2d. Kiểu chơi Biến tấu (nhóm B, 30/11)
**Cổ điển vẫn là mặc định** và chạy đúng như trước: cùng lịch sự kiện, cùng lượt rút ngẫu nhiên. Biến tấu giữ nguyên hành trình (Tim Hồng, cởi đồ qua lá bài, Bộ Tư thế, lá cuối) và thêm hai thứ, mỗi thứ tắt được ở Thiết lập.
- **Sự kiện mới** (`remix.newEvents`, `gameEvents.ts`):
  - Ba mốc 25 / 50 / 75% vẫn có ba lượt sự kiện. Biến tấu lấy **hai trong ba sự kiện mới** cùng **một sự kiện cổ điển**, rồi xáo. Luật "Nhân đôi không rơi vào 75%" vẫn giữ.
  - **Bịt mắt** (`blindfold`): lá kế tiếp của người tới lượt, người đó nhắm mắt, người kia đọc to. Làm xong được **+1★** (`BLINDFOLD_STAR_REWARD`). Lá có dòng "Bịt mắt · Em đọc to"; thanh đầu ghi "Bịt mắt lá kế".
  - **Xúc xắc** (`dice`, `data/eventDice.ts`): lắc ra một hành động, một chỗ và số giây theo mốc (10–20 / 15–30 / 20–45 giây). Người tới lượt làm cho người kia, có đếm ngược. Xong được **+2★** (`DICE_STAR_REWARD`); bỏ qua không bị phạt.
  - **Luật tạm thời** (`rule`, `data/tableRules.ts`, 15 luật, 5 luật mỗi mốc, nóng dần): một luật nhỏ cho **3 lượt** tới (`RULE_TURNS`), hiện thay dòng gợi ý dưới Tim Hồng kèm "còn N lượt". Hết 3 lượt thì bàn hỏi "Giữ được luật chứ?" trước lượt rút kế; giữ được thì **+1★ mỗi người** (`RULE_STAR_REWARD`).
  - Sao của Biến tấu ghi là `remix_stars`. Bảng tổng kết có dòng "Sự kiện Biến tấu: Anh +N★ · Em +N★".
- **Lá tự viết cho nhau** (`remix.partnerCards`, `utils/partnerCards.ts`, `PartnerCardsWriter`):
  - Trước lá đầu, mỗi người lần lượt viết **tối đa 3 lá** cho người kia, sau một màn "Đưa máy cho Em" để không ai đọc lá của nhau. Mỗi lá chọn loại (Thử thách / Sự thật), độ nóng (Nhẹ nhàng 2★ / Thân mật 3★ / Nồng nhiệt 4★) và tối đa 200 ký tự; có gợi ý sẵn. Bỏ qua được.
  - **Khi nào lá tới** (`pickDuePartnerCard`): mỗi độ nóng có một dải Tim Hồng (Nhẹ nhàng 0–39%, Thân mật 35–69%, Nồng nhiệt 65–99%).
    - Trong dải, ở lượt của người nhận, lá có **40%** cơ hội thay cho lượt rút.
    - Còn cách cuối dải **10%** mà chưa tới thì lá được buộc ra.
    - Lá Sự thật không ra khi lượt này đến hẹn cởi đồ. Vì vậy một lá Sự thật đang chờ sẽ ra ngay ở **lượt rảnh đầu tiên** của người nhận, không đợi 40%.
    - Lá không ra khi đang chờ một lượt "Tăng khó".
  - Lá tự viết tính sao, % và cởi đồ như lá trong bộ. Nhưng nó **không có tim, không có "⋯"**, không đổi được và không có "Lá nhẹ hơn". **Bỏ qua không bị phạt**. Lá không vào Bộ sưu tập và không bao giờ được gửi đi (`isPartnerCardId`).
  - Lá chỉ nằm trong ván đang lưu trên máy (`TableSnapshot.partnerCards`) và mất khi ván kết thúc.
- **Mô phỏng B4** (`simulate-journey.ts --style=remix`, 600 ván mỗi dòng, bộ bài staging 30/11):

| Ván | Phút (p10–p90) | Cởi hết trước 100% | Ghi chú |
| :--- | :---: | :---: | :--- |
| Cổ điển | 69,2 (65,5–72,8) | 89,5% | 100% vào Bộ Tư thế, 0 ván kẹt. Cùng hạt giống thì ra đúng số cũ |
| Biến tấu, không viết lá | 69,3 (65,1–73,6) | 92,5% | Mỗi ván: Bịt mắt 0,6 · Xúc xắc 0,5 · luật giữ 0,3 / không giữ 0,1. +2,3★ từ sự kiện Biến tấu |
| Biến tấu, mỗi người 3 lá | 68,1 (63,8–72,2) chưa tính viết lá; **khoảng 73** khi tính | 91,5% | Viết 6 lá và đưa máy mất khoảng 5 phút trước lá đầu |

  - Không viết lá: Biến tấu dài hơn Cổ điển 0–0,1 phút, trong mục tiêu 0–3 phút.
  - Viết đủ 6 lá: phần chơi ngắn hơn khoảng 1 phút, vì lá tự viết thay chỗ một lượt rút và ra 2–4★. Nhưng cộng khoảng 5 phút viết lá thì cả buổi **dài hơn khoảng 4 phút**, hơi quá mục tiêu. Con số này dựa trên giả định 45 giây cho mỗi lá; viết ít lá hơn thì ngắn hơn.
  - **Chủ dự án chọn giữ như vậy (30/11)**: trung bình **1,1 trong 6 lá tự viết không kịp ra**, chủ yếu là lá **Sự thật Nồng nhiệt** (khoảng 0,3 lá mỗi người). Từ 65 đến 99% gần như lượt nào cũng đến hẹn cởi đồ, nên lá Sự thật ít có lượt rảnh.
    - Nếu ép lá Sự thật ra cả khi đến hẹn cởi đồ thì "cởi hết trước 100%" rơi từ 92% xuống 69%.
    - Bản đang chạy chọn "lượt rảnh đầu tiên": số lá không kịp ra giảm từ 1,3 xuống 1,1, và lịch cởi đồ không bị ảnh hưởng.
  - Giả định thời gian (đặt trong script): Bịt mắt +10 giây, đọc to +15 giây, Xúc xắc 30 giây + số giây lắc ra, Luật 15 giây + 10 giây hỏi lại, viết một lá 45 giây, đưa máy 15 giây.

### 4.2e. Quà & bất ngờ (03/12)
Chủ dự án muốn các ván khác nhau một chút thay vì cứng nhắc, và vẫn giữ đúng luật quần áo.
- Luật nằm ở `utils/surprises.ts`, chữ ở `data/surpriseCopy.ts`. Cả hai dùng chung với app.
- Giao diện mới: web `components/game/GiftBox.tsx`, `LuckyWheel.tsx`, `StarBet.tsx`; app có các file cùng tên trong `src/components/game/`.
- **Công tắc** "Quà & bất ngờ" ở trang Kiểu chơi của Thiết lập (`GameSettings.surprises`), mặc định bật, áp cho cả Cổ điển lẫn Biến tấu. Tắt thì ván chơi đúng như trước 03/12 (mốc 25/50/75, không có các phần dưới đây).
- **Luật chung:**
  - Không phần nào bắt cởi đồ ngoài lịch cởi đồ và luật phạt.
  - Không phần nào đổi trần sao theo trang phục, trừ lá bất ngờ (+1★, và chỉ với lá không đụng tới đồ).
  - Phần nào cũng bỏ qua được và không bị phạt.
- **Tính khí của ván** (`TEMPERAMENT_RATES`, `TEMPERAMENT_GAIN_SCALE`): bốc lúc vào bàn, lưu trong ván, người chơi không thấy.

  | Tính khí | Xác suất | Tim Hồng mỗi lá (ván Vừa) | Lá bất ngờ (ở lượt được phép) | Lá vàng (mỗi lượt rút) | Hộp quà (sau mỗi lượt) |
  |---|---|---|---|---|---|
  | Êm đềm | 25% | ×0,88 | 28% | 5% | 6% |
  | Bình thường | 50% | ×1 | 50% | 6,7% | 8% |
  | Bốc lửa | 25% | ×1,15 | 72% | 8% | 11% |

- **Ván dài ngắn theo tính khí** (03/12; chủ dự án muốn độ dài ván cũng khác nhau giữa các ván):
  - Cách tính: hệ số của tính khí nhân thêm vào hệ số độ dài ván và nhịp (`getStandardGainScale` = `getGainScale` × `TEMPERAMENT_GAIN_SCALE`). Điểm mỗi lá vẫn làm tròn như trước.
  - Đồng hồ lá của lịch cởi đồ dùng cùng hệ số, nên các món vẫn rải đều trên số lượt dự kiến của ván đó.
  - Phạm vi: chỉ khi bật công tắc, chỉ ở ván Vừa, chỉ cho Tim Hồng. Bộ Tư thế giữ nhịp riêng.
  - Ván Ngắn giữ một nhịp. Khi thử áp cả cho ván Ngắn, tỉ lệ cởi hết trước 100% Tim tụt từ 96% xuống 86%.
  - Kết quả, mô phỏng 1.200 ván mỗi dòng. Trước đó các tính khí lệch nhau dưới 1 phút.

    | Kiểu chơi · Vừa | Êm đềm | Bình thường | Bốc lửa |
    |---|---|---|---|
    | Cổ điển | 70,1 phút | 67,2 phút | 64,8 phút |
    | Biến tấu | 69,5 phút | 66,8 phút | 63,6 phút |

  - Chọn hệ số: lúc đầu Êm đềm là ×0,85. Hệ số đó làm ván dài thêm 4 phút, trong khi Bốc lửa chỉ ngắn đi 3 phút, nên đã nâng lên ×0,88.
  - Đánh đổi:
    - Hai lượt cởi liền ở Cổ điển · Vừa tăng từ khoảng 20% lên 24%, vì ván Bốc lửa có ít lượt hơn.
    - Lá bất ngờ ít hơn, 0,7 thay vì 0,9 mỗi ván, vì ván Bốc lửa còn ít lượt dư cho cổng lá bất ngờ.

- **Mốc sự kiện xê dịch** (`EVENT_MARK_SPREAD` = 5):
  - Mỗi ván bốc mốc của ba lượt sự kiện trong các khoảng 20–30%, 45–55% và 70–80% Tim Hồng, rồi lưu trong ván (`GameEventsState.marks`).
  - Ván lưu từ trước, hoặc khi tắt công tắc, vẫn dùng mốc 25/50/75%.
  - Luật "Nhân đôi không rơi vào mốc cuối" giữ nguyên.
- **Lá bất ngờ** (chip "Bất ngờ!"):
  - Là một lá cao hơn trần sao của trang phục 1★, chỉ chọn trong các lá không kèm cởi đồ và không đòi trang phục (`selectSurpriseJourneyCard`).
  - Làm xong thì nhận sao của lá, cộng thêm **+2% Tim** (`SURPRISE_HEART_BONUS`, nhân theo độ dài ván như mọi điểm Tim; nguồn `surprise_bonus`).
  - Chỉ ra khi đủ mọi điều kiện sau:
    - từ lượt rút thứ 3 và khi Tim còn dưới 60%;
    - tối đa 2 lá mỗi ván, hai lá cách nhau ít nhất 4 lượt;
    - lượt đó không tới hẹn cởi đồ và không có "Tăng khó" đang chờ.
  - **Chỉ khi lịch cởi đồ còn dư ít nhất 3 lượt** (`SURPRISE_MIN_SLACK`). Số lượt dư là số lượt còn lại dự kiến trừ số lượt cần cho các món còn lại (`getClothingPlanSlack`).
    - Lý do: lá bất ngờ làm Tim nhanh hơn khoảng một lượt. Không có cổng này, tỉ lệ cởi hai món liền nhau từ lá bài tăng từ 16% lên 28%.
    - Hệ quả: lá bất ngờ thường ra sớm (trung vị khoảng 8% Tim) và gần như không có ở ván Ngắn, vì ván Ngắn cần mọi lượt cho lịch cởi đồ.
  - Sau lá bất ngờ, các món chưa tới hẹn được rải lại trên đồng hồ lá (`replanClothingSchedule`).
- **Lá vàng** (viền vàng, chip "Lá vàng"):
  - Khoảng 1 trong 15 lượt rút Tim Hồng, và không trùng với lá bất ngờ. Không rơi vào lá có hiệu ứng như "Chuyển lượt" (lá đó không cho sao).
  - Làm xong thì sao của lá được tính **gấp đôi** (`GOLDEN_STAR_MULTIPLIER`). Tim không đổi. Bỏ qua chỉ mất phần thưởng.
  - Bản đầu nhân Tim ×1,5: ván ngắn đi và có ván phải cởi ba món liền ở cuối, nên đã bỏ.
- **Hộp quà bất ngờ:**
  - Hiện trước một lượt rút, ở cả pha Tim Hồng lẫn Bộ Tư thế. Tối đa 2 hộp mỗi ván, từ lượt 3, hai hộp cách nhau ít nhất 5 lượt.
  - Lượt đếm ở cả hai bộ bài (`SurpriseState.turns`: lá làm xong, bỏ qua hay "Chuyển lượt"). Trước 17/12 hộp quà đếm theo lượt rút Tim Hồng, nên sang Bộ Tư thế bộ đếm đứng yên: hộp đầu mở ở Bộ Tư thế thì hộp thứ hai không bao giờ tới. Ván lưu trước đó lấy `turns` bằng số lượt rút.
  - "Mở quà" bốc một món cho người tới lượt. "Bỏ qua" đóng hộp, và món quà mất.
  - Quà ở pha Tim Hồng (trọng số trong ngoặc): +3★ (3), một lần đổi lá miễn phí (2), thêm một lần "Lá nhẹ hơn" (2, chỉ khi người đó đã dùng lần của mình), chọn 1 trong 2 lá cho đối phương ở lượt sau (2).
  - Quà ở Bộ Tư thế: +3★ (3), đổi lá miễn phí (2), một lần Rút 2 chọn 1 miễn phí (2).
  - Phiếu được giữ theo người (`GiftTokens`) và hiện trên thẻ phép với chữ "Miễn phí". Ở Bộ Tư thế, phiếu của người tới lượt được dùng trước, không có thì dùng phiếu của người kia.
  - Phiếu "Chọn lá cho đối phương" chưa dùng khi mở Bộ Tư thế thành phiếu "Rút 2 chọn 1 miễn phí" của cùng người (`convertTokensForPosition`, chủ dự án chọn 17/12), báo một dòng sau thông báo của lượt.
- **Vòng quay may mắn** (chỉ ở pha Tim Hồng):
  - Một lần mỗi ván, trước lượt rút, khi Tim tới một điểm bốc sẵn trong khoảng 30–70%.
  - 8 ô xen kẽ: 4 ô quà (hai ô +3★, Đổi lá, Chọn lá) cho người tới lượt, và 4 ô "Việc vui" cho một trong hai người.
  - Quay khoảng 2 giây; khi giảm chuyển động thì ra kết quả ngay. Bỏ qua được.
  - Chữ trên ô luôn đứng thẳng khi vòng quay (mỗi chữ tự quay ngược lại), mỗi từ một dòng ("Việc / vui"), cách tâm 67/200, cỡ 10,5px. Web và app giống nhau (từ 17/12).
- **Phạt nhẹ:**
  - Hộp phạt khi bỏ lá có thêm nút "Quay phạt nhẹ". Nút này bốc một trong 12 việc nhỏ: hôn má, khen một câu, bóp vai 15 giây, ôm 10 giây, nhảy một điệu…
  - Việc "trả 2★ cho đối phương" chỉ có khi người đó có từ 2★ trở lên.
  - Trong một ván, việc đã gặp không lặp lại khi còn việc khác. Danh sách này nằm trong ván đã lưu (`SurpriseState.forfeitsUsed`), nên tải lại trang không đưa việc cũ quay lại.
  - Đã quay thì phải làm: hộp phạt chỉ còn nút "Xong, chuyển lượt". Esc, chạm ra ngoài, nút X, "Quay lại lá bài" và nút Back của Android đều không đóng nữa (17/12). Trước đó người chơi quay lại lá được, rồi bỏ lá lần nữa để quay việc khác.
  - Việc "trả 2★" chỉ trừ sao lúc bấm Xong, sau điểm hoàn tác, nên Hoàn tác trả lại 2★. Ở vòng quay, việc này trừ ngay vì kết quả vòng quay là cuối cùng.
  - Các lựa chọn cũ của hộp phạt giữ nguyên.
- **Chuỗi lửa** (chip 🔥N trên thanh đầu, từ 2):
  - Đếm số lá làm liền không bỏ, chung cho cả hai người và ở cả hai bộ bài.
  - Đủ 3 lá: +2★ mỗi người. Đủ 5 lá: người vừa làm được một lần đổi lá miễn phí.
  - Mỗi chuỗi chỉ thưởng mỗi mốc một lần. Bỏ một lá thì chuỗi về 0.
- **Đặt cược sao:**
  - Áp cho lá Thử thách có hẹn giờ ở pha Tim Hồng, trước khi bấm Bắt đầu. Đối phương đặt 1–3★ từ ví mình làm phần thưởng, hoặc không cược.
  - Làm xong kịp giờ: người làm nhận số sao cược. Không kịp hoặc bỏ qua: số sao về lại người cược (`settleBet`). Cược không bao giờ sinh thêm sao, và bỏ lá không bao giờ có lời (chủ dự án chọn 17/12).
    - Trước 17/12: làm kịp thì người cược nhận gấp đôi, tức thêm sao từ hư không; bỏ lá thì người làm lấy sao cược. Cách lợi nhất là cược 3★ ở mọi lá có giờ, và người làm có lợi khi bỏ lá.
  - "Kịp giờ" là đồng hồ chưa từng chạm 0. Đã hết giờ thì bấm +15s hay đếm lại cũng không cứu được cược (`timedOutRef`, giữ qua Hoàn tác). Trước 17/12 hai nút đó làm cược luôn thắng.
  - Chỗ đặt trên web: dải cược nằm đè lên mép dưới lá, chỗ dòng "Thời gian · Chờ bắt đầu" (nút chính đã ghi số giây), và ẩn khi đồng hồ chạy.
    - Bản đầu đặt dải cược ở ô thông báo trên đầu lá. Ô đó không nhận chạm (`pointer-events: none`), nên người chơi không bấm được, và dải còn che hàng chip của lá. Đã sửa ngày 03/12.
  - Chỗ đặt trong app: dải cược nằm trên các nút, cạnh lá.
- **Lưu ván:** `TableSnapshot.extras` giữ tính khí, số lượt rút và số lượt của cả hai bộ bài, lá bất ngờ và lá vàng, hộp quà, vòng quay, chuỗi, phiếu, cược và phạt nhẹ đã gặp. Ván lưu trước 03/12 đếm lượt từ số lá đã dùng và không có vòng quay (`hydrateSurpriseState`).
- **Tổng kết:** dòng "Quà & bất ngờ: Anh +N★ · Em +N★" (sao loại `surprise_stars`).
- **Nhịp ván khi bật và tắt.** Mô phỏng 800 ván mỗi dòng trên bộ bài sau gói 03/12 (staging r402 cộng gói 03/12, 299 lá). Cột "2 lượt cởi liền" là tỉ lệ ván có hai lượt rút liền nhau cùng bắt cởi đồ, không tính cởi do bỏ lá.

  | Kiểu chơi · độ dài | Bật: phút (p10–p90) | Tắt: phút (p10–p90) | Lá bất ngờ mỗi ván (tỉ lệ ván có) | 2 lượt cởi liền (bật / tắt) |
  |---|---|---|---|---|
  | Cổ điển · Vừa | 67,2 (63,2–71,3) | 67,2 (63,2–71,1) | 0,9 (75%) | 21% / 15% |
  | Biến tấu · Vừa | 66,7 (62,3–70,9) | 66,5 (62,5–70,3) | 0,8 (69%) | 15% / 12% |
  | Cổ điển · Ngắn | 41,0 (37,8–44,2) | 40,1 (37,0–43,3) | gần 0 (0,6%) | 99% / 99% |
  | Biến tấu · Ngắn | 40,7 (37,5–44,1) | 39,5 (36,2–42,8) | 0 | 98% / 97% |

  - Mọi dòng: 100% ván vào Bộ Tư thế, 0 ván kẹt, 0 lá lặp. Món đồ đầu vẫn ở lượt rút thứ 4–5 (trung bình 4,7) như khi tắt.
  - Cởi hết trước 100% Tim: ván Vừa 99% (tắt: 99,4%), ván Ngắn 96–97% (tắt: 95–99%).
  - Một ván Cổ điển · Vừa có trung bình 1 lá vàng, 1,4 hộp quà, 1 vòng quay và 0,3 lần phạt nhẹ, và hai người thêm khoảng 13★.
  - Lá bất ngờ làm pha Tim Hồng ngắn đi khoảng 1 lượt rút (18,6 lượt so với 19,5 khi bật mà không có lá bất ngờ). Hộp quà, vòng quay và phạt nhẹ cộng lại thêm khoảng chừng ấy thời gian, nên độ dài ván gần như không đổi.
  - Trước khi tính khí đổi nhịp Tim Hồng, các tính khí lệch nhau dưới 1 phút (Êm đềm 67,5 · Bình thường 67,3 · Bốc lửa 66,8 phút). Từ 03/12 chúng lệch nhau khoảng ±3 phút (xem "Ván dài ngắn theo tính khí").
  - Ván Ngắn có hai lượt cởi liền ở gần như mọi ván, cả khi tắt: ván Ngắn ít lượt rút mà vẫn đủ số món. Phần này không đổi điều đó.
- **Chọn cổng lá bất ngờ** (mô phỏng 2000 ván mỗi dòng, Cổ điển · Vừa; cờ `--min-slack` và `--surprise-rate` của `simulate-journey.ts`):

  | Cách chạy | Phút | Lá bất ngờ mỗi ván (tỉ lệ ván có) | 2 lượt cởi liền |
  |---|---|---|---|
  | Tắt "Quà & bất ngờ" | 67,2 | – | 15,1% |
  | Bật, không có lá bất ngờ | 68,7 | 0 | 14,5% |
  | Bật, cổng 3 lượt dư (bản chơi) | 67,4 | 0,9 (74%) | 19,3% |
  | Cổng 4 lượt dư | 68,1 | 0,3 (31%) | 17,7% |
  | Cổng 4 lượt dư, lá bất ngờ ×1,4 | 68,0 | 0,5 (41%) | 16,9% |
  | Cổng 5 lượt dư, lá bất ngờ ×1,4 | 68,5 | 0,1 (12%) | 14,0% |

  - Phần tăng thêm của "2 lượt cởi liền" là do lá bất ngờ: hộp quà, lá vàng, vòng quay và phạt nhẹ không đổi tỉ lệ này.
  - Cổng chặt hơn bớt được ít ván cởi liền nhưng làm mất phần lớn lá bất ngờ. Chủ dự án chọn khoảng 1 lá bất ngờ mỗi ván, nên giữ cổng 3 lượt dư.
- **Bot chơi trọn ván** (web build trong scratchpad, `vite preview`; bấm bằng sự kiện chuột thật):
  - 390×844 Cổ điển: 29 lượt rút, có lá vàng, lá bất ngờ, 3 lần cược, 2 hộp quà ("+3★ cho Mai", "+3★ cho Hoàng"), phạt nhẹ, vòng quay, hỏi nhịp và chuỗi. Tổng kết "Quà & bất ngờ: Hoàng +21★ · Mai +10★". 0 lỗi, 0 lần kẹt.
  - 1366×768 Biến tấu: 31 lượt rút, có lá bất ngờ, 3 lần cược, phạt nhẹ, vòng quay và hộp quà. 0 lỗi.
  - Cả 3 lần cược ở mỗi cỡ: điểm bấm trúng nút cược, dải cược nằm trong màn hình và không che hàng chip của lá.
- **Bot chơi trọn ván trên app** (Metro web, Cổ điển; bấm bằng sự kiện chuột thật):
  - Công tắc "Quà & bất ngờ" mặc định bật.
  - 844×390: 3 lần cược (dải cược hiện "Em cược 3★" trên các nút), 2 hộp quà (một hộp mở: "Anh chọn lá cho Em ở lượt sau", một hộp bấm "Bỏ qua"), vòng quay ra "+3★ cho Em", 3 lần phạt nhẹ, có lá vàng và lá bất ngờ, Chuỗi lửa tới 🔥7. Tổng kết "Quà & bất ngờ: Anh +17★ · Em +26★", ván vào Nhật ký, 0 lỗi.
  - 1024×768, giảm chuyển động: 3 lần cược, hộp quà, vòng quay ra một việc vui, 3 lần phạt nhẹ, lá vàng, lá bất ngờ, Chuỗi lửa tới 🔥9. 0 lỗi.
  - Tải lại trang giữa ván (lượt 8): bàn hiện lại đúng chỗ, và phần "Quà & bất ngờ" của ván (`table.extras`: tính khí, mốc vòng quay, số hộp quà, chuỗi, phiếu) giống hệt trước khi tải. Một lần chạy song song với bot khác thì Metro (bản dev) chậm hơn 60 giây mới hiện lại bàn, rồi ván vẫn chơi tiếp đúng trạng thái.

### 4.3. Trần sao & Phối trọng số theo Trang phục (`WardrobeDifficultyProfile`)
Hệ thống lấy trạng thái trang phục của **người mặc NHIỀU đồ nhất** (`dressed` > `underwear_only` > `empty`) làm chuẩn để tránh việc một người bị phạt cởi đồ sớm kéo cả bàn chơi lên bài 4–5★ quá nhanh:

| Trạng thái (`OutfitStage`) | Trần sao (`maxStars`) | Trọng số trang phục (1★ / 2★ / 3★ / 4★ / 5★) |
| :--- | :---: | :--- |
| `dressed` (còn áo hoặc quần ngoài) | 3★ | 45 / 35 / 20 / 0 / 0 |
| `underwear_only` (chỉ còn nội y) | 4★ | 5 / 10 / 20 / 65 / 0 |
| `empty` (đã cởi hết đồ) | 5★ | 3 / 7 / 15 / 25 / 50 |

- **Trần sao kết hợp (`getIntimacyStarCap`)**: Khi còn ít nhất 1 người ở trạng thái `dressed`, trần sao theo thân mật là:
  - **`< 40%`**: tối đa **`3★`** (chặn hoàn toàn bài 4★–5★ trước mốc 40% khi còn mặc đồ ngoài).
  - **`40% – 59%`**: tối đa **`4★`**.
  - **`≥ 60%`**: mở khóa **`5★`**.
  - Nếu cả hai người đều đã đạt `underwear_only` (`4★`) hoặc `empty` (`5★`), hệ thống lấy `max(profile.maxStars, intimacyMaxStars)`.
- **Trọng số sao cuối cùng**:
  $$\text{Weight}(s) = 0.6 \times \text{WardrobeWeight}(s) + 0.4 \times \text{BandWeight}(s)$$
  (Từ `60%` trở lên, `WardrobeWeight(s)` được nâng lên ít nhất bằng `BandWeight(s)` để không bóp nghẹt sao cao).
- **Nếu đang kích hoạt Tăng Độ Khó (`difficultyBoost`)**: toàn bộ trọng số của mỗi bậc sao `s` được dịch chuyển sang bậc sao khả dụng cao hơn kế tiếp (`s' > s`).

### 4.4. Thuật toán chọn bài thông minh (`CardDirector`)
Khi `directorState` được bật (mặc định trong ván chơi), việc rút chia làm 2 tầng (`computeJourneyWeighting`) — **tỉ lệ hiển thị trên màn hình chính là tỉ lệ rút thật**:
1. **Tầng (loại, sao)** nhận đúng phần đã cấu hình: `TypeShare × Pacing × StarWeight(sao | loại)`. Tầng có nhiều lá không còn lấn tầng có ít lá.
2. **Trong một tầng**, lá cụ thể được chọn theo trọng số đạo diễn:
$$\text{CardFactor}(c) = \text{HeatFactor} \times \text{Novelty} \times \text{TargetBalance} \times \text{UnlockPenalty} \times \text{ClothingPreference}$$

- **Ưu tiên lá cởi đồ (`ClothingPreference`, chỉ nhân trong tầng, không bao giờ thu hẹp pool)**: đúng nhóm đồ đang tới lượt ×`1.5`; nhóm đồ chưa xuất hiện (từ 20%) ×`1.25`; giúp người chưa cởi lần nào ×`1.3`.

- **Độ nóng (`heat`, thang 1–10)**: Lấy từ `card.heat` hoặc suy ra (`gentle = 2`, `intimate = 5`, `passionate = 8`, cộng `+1` nếu có `clothingEffect`). So sánh với trung bình `heat` của tối đa 3 lá gần nhất (`recentHeat`):
  - Nếu `heat > recentHeat + 1.5`: nhân `0.28` (tránh sốc nhiệt quá đột ngột).
  - Nếu `heat > recentHeat + 0.5`: nhân `0.65`.
  - Ngược lại: nhân `1.0`.
- **Nhịp độ (`pacing`)**: nếu 2 lá gần nhất cùng loại (`truth`/`dare`), phần của loại đó ở lượt kế tiếp nhân `0.58` (áp ở tầng loại).
- **Độ mới trong ván (`novelty`)**: Chưa rút trong ván → `1.18`; đã từng xuất hiện → `0.72`.
- **Cân bằng cởi đồ (`targetBalanceFactor`)**: Nếu chênh lệch số món đồ đã cởi giữa Nam và Nữ `≥ 2` và lá có `clothingEffect`:
  - Nhắm vào người đang cởi ít hơn: nhân `1.8`.
  - Nhắm vào người đang cởi nhiều hơn: nhân `0.45`.
- **Ưu tiên thẻ chưa mở khóa của tài khoản (`unlockPenalty`)**: Nếu pool ứng viên vẫn còn thẻ chưa có trong `accountUnlockedCardIds`, các thẻ đã mở khóa trước đó bị nhân **`0.1`** (giảm 90% xác suất lặp lại giữa các buổi chơi).
- **Cơ chế chống lặp (`usedCardIds`)**: Các lá đã rút được loại khỏi pool ứng viên; chỉ khi toàn bộ pool hợp lệ đã dùng hết mới tự động reset pool (`didResetPool = true`), vẫn tôn trọng `excludedCardIds` cứng (như lá vừa đổi bài).

---

### 4.5. Xoay vòng: lá của ván trước ít ra lại (`playHistory.ts`, nhóm B3)
- Sau mỗi ván kết thúc, máy ghi lại các lá đã gặp và số thứ tự của ván (`recordGamePlayed`). Khóa lưu là `tod_couples_play_history`, tách theo tài khoản, tối đa 3000 lá. Lá tự viết không được ghi.
- **Hệ số xoay vòng** (`getRotationFactor`):
  - Lá gặp ở ván ngay trước nhân **×0,1**.
  - Hệ số tăng đều tới **×1** sau **7 ván** (`ROTATION_GAMES`).
  - Hệ số này **nhân thêm** vào trọng số đang có. Nó không thay hệ số 0,1 của lá đã mở, không thay hệ số 0,05 của lá "không hợp", và không bao giờ làm bộ bài trống.
  - Áp cho lá thường, lá Tư thế và ba lá Have Sex úp.
- **Tài khoản**: `sync-unlocked` nhận thêm `playHistory` (bản trên máy) và `gameCardIds` (lá của ván vừa xong).
  - Server gộp hai bản (với mỗi lá, ván muộn hơn thắng), rồi tính ván mới sau mọi ván đã biết. Kết quả lưu ở cột `card_history` và `games_played`.
  - Đăng nhập trả lại `playHistory` khi đã có ván, nên hai máy của một cặp xoay vòng như nhau.
  - Admin chỉ thấy **số ván**, không thấy danh sách lá.
  - App chưa có tài khoản nên giữ lịch sử trên máy, như khách trên web.
- **Mô phỏng 10 ván liên tiếp** (80 cặp, bộ bài staging 30/11, `--sessions=10`):

| Ván thứ | Lá thường mới (bật / tắt) | Lá thường của ván trước (bật / tắt) | Lá Tư thế của ván trước (bật / tắt) |
| :---: | :---: | :---: | :---: |
| 2 | 99,9% / 98,2% | 0,2% / 3,1% | 14,6% / 16% |
| 4 | 95,6% / 90,8% | 1,1% / 4,5% | 19% / 23,2% |
| 6 | 83,8% / 79,4% | 1,3% / 6,5% | 19% / 24,4% |
| 8 | 68,7% / 69% | 2,1% / 6,9% | 18,3% / 25% |
| 10 | 54% / 54,2% | 2,2% / 9,5% | 19,6% / 27,4% |

  - Lá thường gần như không còn lặp lại giữa hai ván liền nhau (dưới 3%, khi tắt là 3–9,5%).
  - Bộ Tư thế nhỏ (mỗi ván cần khoảng 10 lá trong một bộ hẹp theo sao và theo lượt), nên vẫn còn 15–20% lá lặp lại; xoay vòng giảm được khoảng 5–8 điểm từ ván thứ 5.
  - Lá Have Sex luôn khác ván trước.
  - Tỉ lệ lá **mới** gần như không đổi: xoay vòng chỉ đẩy lá vừa gặp ra sau, không thêm lá cho bộ.

## 5. Hệ Thống Trang Phục & Lịch Trình Cởi Đồ

### 5.1. Cấu trúc lớp đồ (`wardrobe.ts`)
- **Nam (`male`)**: `shirt` (Áo: Áo thun, Sơ mi, Hoodie), `pants` (Quần: Jeans, Quần tây, Quần short), `underwear` (Quần lót: Briefs, Boxer briefs, Boxers). *(Có thêm geometry riêng cho `bra` khi nhận áo lót nữ qua hiệu ứng Đổi đồ — giữ nguyên ID, slot, kiểu gốc và màu mà không áp SVG nữ trực tiếp lên thân nam)*.
- **Nữ (`female`)**: `shirt` (Áo thun, Blouse, Camisole), `pants` (Jeans, Quần tây, Quần short), `bra` (Cổ điển, Bralette, Áo lót thể thao), `underwear` (Bikini, Cạp cao, Boyshort).
- **Bảng 8 màu chuẩn**: Hồng (`#FF6B9D`), Trắng kem (`#FFF5EC`), Đỏ rượu (`#7A1F2B`), Đen (`#19151A`), Navy (`#263A67`), Xanh ngọc (`#2A9D8F`), Tím (`#7950A8`), Vàng (`#D4AF37`).
- **Thứ tự lớp bắt buộc (`getRemovableGarmentSlots`)**:
  - `shirt` và `pants`: luôn cởi được trước.
  - `bra`: **chỉ cởi được khi không còn `shirt`**.
  - `underwear`: **chỉ cởi được khi không còn `pants`**.

### 5.2. Các hiệu ứng trang phục (`ClothingEffect`)
1. `remove_garment` (`target: 'self' | 'opponent'` trên bài thường; `'male' | 'female' | 'both'` trên Tư thế): Mở dialog chọn món đồ hợp lệ. Nếu `target === 'both'`, mở `DualGarmentRemovalDialog` xác nhận nguyên tử cho cả hai người.
2. `swap_garments`: Mở `GarmentSwapDialog` — trao đổi nguyên tử 1 món đồ hợp lệ từ mỗi người (cho phép khác slot; nếu người nhận đang có đồ ở slot đó thì món cũ bị thay thế và ghi nhận `action: 'replaced'`). Món bị thay mất khỏi người, nên lịch cởi đồ trừ một mốc của người đó (`consumeScheduledRemoval` không kèm lượt, nên không có lá nghỉ thừa; 17/12).

> **Mục tiêu**: mọi món đồ đều được cởi **qua lá bài** trong Tim Hồng, rải đều theo số lá chứ không dồn về cuối; Bộ Tư thế chỉ mở khi cả hai đã cởi hết.

**Mô phỏng trước và sau khi chuyển sang đồng hồ lá** (01/12/2026, `scripts/simulate-journey.ts --runs=400`, phần `standard.removalTimeline`; trang phục mặc định 3 + 4 món):

| Ván | Món đầu ở lá | Món đầu ở lá 4–5 | Số lần cởi theo 5 phần số lá | Ván có 2 lá cởi liền nhau (chỉ do lá) | Chuỗi cởi liền dài nhất (p90) | Cởi hết trước 100% | Phút |
| :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: |
| Vừa, giữ nhịp | 9,3 → 4,8 | → 88% | 0/7/27/32/35% → 8/23/25/25/19% | 99% → 26% (16%) | 4 → 2 | 87% → 99% | 66,2 → 65,3 |
| Vừa, chậm lại | 9,2 → 4,7 | → 90% | 0/12/30/31/26% → 12/25/28/20/15% | 97% → 21% (7%) | 3 → 2 | 99% → 100% | 73,9 → 73 |
| Vừa, nóng hơn | 9,1 → 4,7 | → 92% | 0/8/26/34/33% → 8/23/25/26/19% | 99% → 33% (20%) | 5 → 2 | 90% → 100% | 60,4 → 59 |
| Ngắn, giữ nhịp | 5,9 → 4,1 | → 96% | 0/12/30/35/23% → 1/28/26/25/20% | 100% → 100% | 7 → 4 | 93% → 97% | 39,1 → 39,1 |
| Ngắn, nóng hơn | 5,9 → 4,1 | → 98% | 0/12/31/35/23% → 1/28/25/26/21% | 100% → 100% | 7 → 5 | 92% → 95% | 38,4 → 38,1 |
| Vừa, giữ đồ lót | 8,9 → 4,7 | → 92% | 0/18/50/32/1% → 20/27/26/21/7% | 77% → 6% (0%) | 3 → 1 | 100% → 100% | 66,8 → 66,8 |
| Vừa, Biến tấu | 9,1 → 4,7 | → 90% | 0/10/26/32/33% → 9/23/27/26/15% | 98% → 20% (6%) | 4 → 2 | 94% → 100% | 66,2 → 65,3 |

- "Chỉ do lá": bỏ các cặp có một lần cởi vì **phạt khi bỏ lượt** (cặp đôi tự chọn cách phạt đó); trong ngoặc là phần còn lại.
- Ván Ngắn còn đủ 7 món có khoảng 13–14 lá: không đủ chỗ cho một lá nghỉ giữa mỗi món, nên lịch xếp chúng **theo cặp liền nhau, rải khắp ván** (trước đây dồn 4–7 món vào mấy lá cuối). Giữ đồ lót hoặc trang phục ít món hơn thì có lá nghỉ như ván Vừa.
- Ván Vừa: 7 món trong khoảng 19–20 lá, nên trải đều gần như cứ hai lá một món; phần ngẫu nhiên nằm ở lá đầu (4 hay 5), chỗ trống dư, ai cởi và lá Thử thách nào mang lệnh cởi.

1. **Clothing Journey (`clothingJourney.ts`)**:
   - 6 cửa sổ thân mật: `[20–35]`, `[35–50]`, `[50–65]`, `[60–75]`, `[75–88]`, `[85–97]`, yêu cầu tối thiểu `2` lượt kể từ lần cởi đồ gần nhất (`turnsSinceClothing >= 2`).
   - 5 mức cường độ trang phục (`C1..C5`) với cửa sổ thân mật tương ứng (`C1: 20–40`, `C2: 35–55`, `C3: 50–70`, `C4: 65–85`, `C5: 80–100`, biên độ linh hoạt `±15%`), nhưng **không lá cởi đồ cố định nào xuất hiện trước 20%** (`FIXED_CLOTHING_MIN_PERCENT`).
   - Cấm lá `both` ở `< 20%`. Các ưu tiên (nhóm đồ đang tới lượt, cân bằng lần cởi đầu `firstRemoval`) chỉ còn là hệ số nhân trong tầng sao (xem 4.4), không lọc cứng pool nữa.
2. **Dynamic Clothing Scheduler (`dynamicClothingScheduler.ts`)**: lịch cởi theo **số lá**, không theo % (01/12/2026). Lịch cũ theo % (đồ ngoài 20–62%, đồ lót 60–92%, ép từ 88%) dồn đồ về cuối, vì cuối ván mỗi lá làm Tim tăng nhanh hơn và mỗi lần cởi còn cộng thêm %.
   - **Đồng hồ lá** (`buildCardClock(config, gainScale, bandShift)`): % Tim Hồng dự kiến trước mỗi lượt rút, tính từ tỉ lệ sao của từng chặng × điểm Tim mỗi sao × hệ số độ dài và nhịp, theo đúng `progressionConfig` đang chạy (Admin đổi được). Mỗi lá có cởi đồ cộng thêm `cardRemovalBonus` (đã nhân hệ số), nên ván ngắn lại tương ứng (`expectedDrawsLeft`).
   - **Lập lịch** (`createDynamicClothingSchedule(outfits, random, clock)`), một mốc cho mỗi món đồ đang mặc (đồ lót "giữ lại" không có trong lịch):
     - món đầu ở **lá thứ 4 hoặc 5**, ngẫu nhiên (`FIRST_REMOVAL_CARDS`);
     - món cuối xong trước khi đồng hồ chạm 100% ít nhất **2 lá** (`REMOVAL_END_MARGIN_CARDS`);
     - ở giữa, mỗi món lấy một lá ngẫu nhiên trong đoạn của nó, giữa hai món luôn có **một lá không cởi**;
     - không đủ chỗ cho điều đó (ván Ngắn còn đủ 7 món): món đầu ở lá 4, lề cuối còn 1 lá, các món đi theo **cặp liền nhau, không bao giờ ba**, các cặp rải khắp ván theo thứ tự ngẫu nhiên;
     - người cởi theo thứ tự **ngẫu nhiên nhưng cân bằng** (`balancedTargets`): không ai đi trước phần đồ của mình quá 1 món. Bỏ kiểu luân phiên cứng Nam ↔ Nữ;
     - mỗi mốc lưu lượt dự kiến `triggerRound` (lượt 1 = lá đầu) và % dự kiến `triggerIntimacyPercent`. Ván lưu trước 01/12/2026 không có `triggerRound` thì dùng % như cũ.
   - **Lúc chơi** (`getActiveClothingRemovalTarget(state, %, outfits, clock, round)`):
     - mốc đến hẹn khi tới lượt dự kiến, không bao giờ trước lá thứ 4;
     - **lá nghỉ** (`isClothingRestDraw`): lá ngay sau một lần cởi, dù từ lịch, từ lá tự có lệnh cởi hay từ phạt (`lastRemovalRound`), không đòi cởi, và lượt rút đó bỏ các lá tự có lệnh cởi (`SelectJourneyCardOptions.clothingRest`). Trừ khi số lá dự kiến còn lại không đủ cho một lá nghỉ giữa các món (`< 2 × số món − 1`);
     - **gấp**: số lá dự kiến còn lại ít hơn số món còn trên người, hoặc Tim đã 100%: lượt nào cũng đòi cởi, người còn nhiều đồ hơn cởi trước. Thay cho mốc cứng 88% cũ;
     - mốc đến hẹn **buộc lượt rút ngẫu nhiên là `Dare` ngay** (`shouldForceClothingDare`). Bỏ kiểu "cho qua một lượt" vì mỗi lần chờ đẩy các món sau dồn về cuối.
   - `GameTable` chỉ gắn `clothingEffect: remove_garment` vào lá `Dare` chưa có hiệu ứng (tuyệt đối **không gắn vào câu hỏi `Truth`**). Nội dung lá giữ nguyên; mặt lá hiện dải **"Kèm: …"** cho biết ai cởi.
   - Lá Standard `remove_garment` với `target: 'both'` = **mỗi người cùng bỏ 1 món** (2 món/lá).
   - Mọi lần cởi đồ ngoài lịch (lá có `clothingEffect` cố định, cởi đôi `both`, hoặc **phạt `penalty`**) đều gọi `consumeScheduledRemoval(state, người, lượt)`: trừ vào lịch chờ của người đó (không bao giờ đòi cởi vượt số đồ) và ghi lượt cởi để lá kế là lá nghỉ.
   - Lượt bị bỏ qua (`skipped`) hoặc đổi bài (`rerolled`): mốc lùi **2 lá** (`SKIPPED_REMOVAL_DELAY_CARDS`).
   - Đổi nhịp ở mốc 50%: `retimeClothingSchedule` giãn hoặc co các mốc chưa tới hẹn theo đồng hồ mới; mốc đã tới hẹn giữ nguyên.

---

## 6. Chuyển Pha Đồng Thuận & Giai Đoạn 2: Bộ Tư Thế (`position` / Luxury)

### 6.1. Điều kiện mở khóa & Pha `position_consent`
1. Thanh Tim Hồng đạt **100%** và **cả hai đã cởi hết (`'empty'`)** → chuyển sang `position_consent` (nếu còn đồ, tiếp tục Standard ở mốc 100% với yêu cầu cởi nốt — kể cả khi lượt bị bỏ qua).
2. **Xác nhận đồng thuận một lần** ở đầu pha Tư thế (không lặp lại popup đồng thuận ở từng lá).
3. **Chuẩn bị trang phục (`source: 'preparation'`)**:
   - Trước khi rút Tư thế, cả hai bắt buộc bỏ hết các món đồ đã chọn theo đúng thứ tự lớp.
   - Sự kiện `preparation` **không cộng sao, không cộng thân mật, không tính là luật phạt**, và **không ghi đè outfit mặc định** của ván sau.
   - Có thể hủy bất kỳ lúc nào để kết thúc ván ở mốc Tim Hồng 100% (`pink_complete`).
   - Selector Tư thế vẫn kiểm tra lại `outfits.every(o => getOutfitStage(o) === 'empty')` ở runtime để đảm bảo an toàn.

### 6.2. Thang sao Tư thế (`6★ – 10★`) & Đường cong Luxury
*(Schema v2 tự động migrate các bản lưu cũ `1..5★` → `6..10★` qua `positionStarMigration.ts`)*

#### Cấu hình mặc định trong mã nguồn (`DEFAULT_LUXURY_PROGRESSION_CONFIG`)
| Mốc Luxury | 6★ | 7★ | 8★ | 9★ | 10★ | Have Sex (`finalCardChance`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **0 – 19%** | 65% | 35% | 0% | 0% | 0% | 0% |
| **20 – 39%** | 30% | 50% | 20% | 0% | 0% | 0% |
| **40 – 59%** | 10% | 35% | 45% | 10% | 0% | 0% |
| **60 – 79%** | 0% | 15% | 45% | 40% | 0% | 0% |
| **80 – 99%** | 0% | 10% | 30% | 60% | 0% | **5%** (độc lập) |
| **100%** | — | — | — | — | — | **100%** (mở màn chọn Have Sex) |

- **Điểm cộng Luxury mặc định (`starGains`)**: `6★ = +9%`, `7★ = +10%`, `8★ = +11%`, `9★ = +12%`, `10★ = 0%` → khoảng **10 lá Tư thế** mỗi ván (mô phỏng: trung bình 10,4; p10–p90: 10–11).
- **Không đặt trọng số cho 10★ trong bảng**: lá kết thúc được chọn theo `family === 'have_sex'`, không theo sao.
- **Cấu hình đang chạy lưu trên cloud** (staging: gains `7/8/9/10`, band `80–99%` có `10★:25`) — nên cập nhật trong Admin theo bảng trên để khớp nhịp ~70 phút.
- **Bộ kiểm tra cấu hình (`validateProgressionConfig` & `validateLuxuryProgressionConfig`)**: Hiển thị cảnh báo trực tiếp trong `ProgressionConfigModal` khi Admin cấu hình đường cong sao/Dare bị lùi nhiệt giữa các mốc, đặt trọng số vào bậc sao không có thẻ, hoặc đặt điểm cộng Luxury quá cao làm hẹp cửa sổ 80–99%.
- Tư thế **không** nhận bonus cởi đồ (`removalApplied = 0`).

### 6.3. Logic rút lá Tối Thượng (`Have Sex`)
- **Phân loại theo `family === 'have_sex'`**, không dựa vào số sao (một lá Tư thế thường vẫn có thể là `10★`, và lá `have_sex` có thể có sao từ `7★–10★`).
- **Không có `clothingEffect` và không có `gameplayEffect`**.
- **Tại 80–99% Luxury**: kiểm tra xác suất `finalCardChance` (mặc định **5%**) độc lập với bảng sao. Nếu trúng → mở **màn chọn lá cuối**; nếu không → rút Tư thế thường (`family !== 'have_sex'`).
- **Tại 100% Luxury**: luôn mở màn chọn lá cuối. Nếu không còn lá `have_sex` hợp lệ, trả về `missing_final` và cho kết thúc an toàn.
- **Màn chọn lá cuối (`selectFinalChoiceCandidates`)**:
  - Úp **3 lá Have Sex khác nhau**; mọi lá có cơ hội như nhau (không phụ thuộc sao), **ưu tiên lá tài khoản chưa mở** (lá đã mở giữ 10% trọng số khi còn lá chưa mở).
  - Cặp đôi **giữ 0,6 giây** trên một lá (hoặc nút dưới lá đã lật) để chọn, tránh chạm nhầm; lá được chọn trượt vào giữa rồi mở lớn. Muốn xem trước: tiêu **10★ lật 2 lá** hoặc **20★ lật cả 3** (đã lật 2 thì nâng lên 3 chỉ thêm 10★), rồi chọn 1 lá.
  - Sao trả từ **ví chung**: trừ người đang tới lượt trước, thiếu thì trừ tiếp người kia (`spendSharedStars`, sự kiện `final_card_flips`).
  - Mỗi ván chỉ mở đúng **1 lá Have Sex**. Admin được cảnh báo nếu catalog có ít hơn 3 lá Have Sex; tài khoản không thể xóa Have Sex xuống dưới 3 lá.
- **Rút Tư thế thường (`pickBalancedPositionCard`)**: sau khi chọn bậc sao, chọn **nhóm tư thế** rút ít nhất trong ván (trọng số `1/(1+số lần đã rút)²`), rồi ưu tiên lá chưa mở của tài khoản. Mô phỏng: Oral cùng nhau 23,5% · Oral (nam làm) 22,5% · Oral (nữ làm) 20,2% · Hand ~32% gộp.
- **Fallback bậc sao tự động**: Nếu band Luxury hiện tại có trọng số = 0 cho mọi bậc sao đang có trong pool ứng viên (hoặc `chooseWeighted` trả `null`), `selectLuxuryPositionCard` tự động chọn bậc sao gần nhất còn thẻ thay vì báo lỗi `no_positive_weight`.
- **Thống kê Tư thế (`PositionSessionStats`)**: Tách bạch 4 chỉ số `drawn` (đã rút), `opened` (đã mở nội dung), `completed` (hoàn thành), `skipped` (bỏ qua).

---

## 7. Hệ Thống Ví Sao & Kỹ Năng Chiến Thuật (`rewards.ts`)

- **Kiếm sao**: Ở giai đoạn Tim Hồng (`standard`), mỗi khi hoàn thành 1 thẻ, người rút nhận số sao bằng đúng bậc sao của thẻ đó (`1★` → `+1★`, ..., `5★` → `+5★`). Sự kiện "Đoán ý" cho thêm +2★ mỗi người cho mỗi câu trùng. Biến tấu: Bịt mắt +1★ và Xúc xắc +2★ cho người làm, giữ được Luật tạm thời +1★ mỗi người (`giftStarsTo`, `giftStars`). Quà & bất ngờ (4.2e) thêm sao từ lá vàng, hộp quà, vòng quay, Chuỗi lửa và cược (loại `surprise_stars`).
- **Tiêu sao**:
  1. **Đổi Bài (`reroll`) — Chi phí `8★`**:
     - Dùng khi đã rút lá bài nhưng không muốn làm (tối đa **1 lần/lượt**, `activeCardWasRerolled`).
     - Không tính là "Bỏ qua", không bị phạt trang phục, không mở khóa lá cũ và loại cứng lá cũ khỏi lượt đổi.
  2. **Tăng Độ Khó (`difficulty_boost`) — Chi phí `10★`**:
     - Kích hoạt khi đang ở trạng thái `idle` (trước khi rút), áp dụng lên **lượt rút kế tiếp của đối phương** (mỗi người tối đa 1 lượt tăng khó đang chờ).
     - Dịch chuyển toàn bộ trọng số sao của lượt đó lên bậc sao khả dụng cao hơn kế tiếp.
     - **Hoàn trả tự động**: Nếu Tim Hồng chạm 100% khi vẫn còn `pendingDifficultyBoosts` chưa tiêu thụ, hệ thống tự động hoàn lại `10★` cho chủ sở hữu (`refunded_difficulty_boost`).
     - Khi Tim Hồng đã 100% (còn đồ phải cởi nốt), thẻ phép Tăng khó không hiện và không mua được (17/12): trước đó mua xong thì cuối lượt đã được hoàn lại ngay.
     - Thẻ phép Tăng khó luôn hiện trước khi rút: thiếu sao thì mờ và ghi "Thiếu N★"; đã đặt thì ghi "Đã đặt cho lượt sau" (xem 3.2i).
  - Phiếu "đổi lá miễn phí" và "Rút 2 chọn 1 miễn phí" từ hộp quà, vòng quay hay Chuỗi lửa (4.2e) được dùng trước ví: thẻ phép ghi "Miễn phí" thay cho giá.
  3. **Ở Bộ Tư thế, bằng ví chung** (`spendSharedStars`: trừ người tới lượt trước, thiếu thì trừ người kia):
     - **Đổi lá (`position_reroll`) — `8★`**: đổi lá Tư thế đang mở, mỗi lá một lần.
     - **Rút 2 chọn 1 (`position_pair`) — `12★`**: hai lá mở cùng lúc, ưu tiên hai nhóm khác nhau; giữ một lá, lá kia về bộ bài.
     - **Chọn nhóm (`position_family`) — `15★`**: lá kế tiếp thuộc nhóm tư thế đã chọn (chỉ hiện nhóm còn lá cho lượt và bậc sao hiện tại, cần ít nhất 2 nhóm).
     - Lượt mua không bao giờ ra lá cuối; khi Luxury 100% thì không bán. Ba món này không đổi bảng tỉ lệ của lượt rút thường.
  4. **Lật lá Have Sex (`final_card_flips`) — `10★` (2 lá) / `20★` (3 lá)**: dùng ví chung ở màn chọn lá cuối (xem 6.3).

---

## 8. Vận Hành, Triển Khai & Kiểm Thử

### 8.1. Lệnh phát triển & kiểm thử
```powershell
npm install
npm run dev                  # Vite local tại http://localhost:3000 (dữ liệu cục bộ)
npm run build                # Build production vào dist/
npm run cf:migrate:local     # Áp migration D1 local
npm run dev:cloud            # Chạy đầy đủ Pages Functions tại http://localhost:8788
npm run lint                 # Kiểm tra TypeScript (tsc --noEmit)
npm test                     # Chạy toàn bộ 45 bộ unit/integration test (kể cả drawAudit, gameSession, gameEvents, gameJournal, unlockSync, loginGuard, accountSafety, playMetrics, legalText, cardFace, contentFixes, surprises)
npm run smoke:game           # Chơi tự động ván thật trong Chrome: lỗi runtime, kẹt ván, nút ra ngoài màn hình, nút bị che, lá xê dịch
                             # bot mở hộp quà, quay vòng quay, thỉnh thoảng cược; mỗi trạng thái ghi "page +Npx" nếu trang dài hơn cửa sổ; với --shots, lần đầu một trạng thái có lỗi hay dài hơn cửa sổ thì chụp thêm problem-<trạng thái>.png
node scripts/smoke-game.mjs --sizes 844x390,740x360,932x430,667x375 --min-fit 640x330   # điện thoại xoay ngang (3.3)
npx tsx scripts/simulate-journey.ts --runs=600    # Mô phỏng Monte Carlo cả ván: nhịp, thời lượng, sự kiện, tiêu sao
#   thêm --length=short --pace=slower|hotter --keep-underwear --exclude=oral,blowjob,handjob,other để thử lựa chọn của cặp đôi
                             # --live=FILE: bộ bài đang chạy (lưu từ GET /api/catalog) · --events=0 --lighter=0 --spend=0: không có các phần mới
#   --style=remix [--partner-cards=0..3] [--rule-kept=0.7]: Biến tấu (sự kiện mới, lá tự viết mỗi người)
#   --sessions=10 --couples=80 [--rotation=0]: mỗi cặp chơi 10 ván liền, có (hoặc không) xoay vòng
#   --surprises=0: tắt Quà & bất ngờ (4.2e) · --forfeit=0.3: tỉ lệ lần bỏ lá được trả bằng phạt nhẹ
#   --temper-pace=0: tính khí không đổi nhịp Tim Hồng (để so, 4.2e)
#   chẩn đoán, bỏ riêng một phần: --surprise-cards=0 (lá bất ngờ) · --golden=0 (lá vàng) · --replan=0 (không rải lại lịch cởi đồ sau lá bất ngờ)
#   chẩn đoán cổng lá bất ngờ: --min-slack=N (chỉ ra khi lịch cởi đồ dư N lượt; game dùng 3) · --surprise-rate=K (nhân xác suất lá bất ngờ)
node scripts/smoke-game.mjs --style remix   # bot chọn Biến tấu, viết lá, chơi Xúc xắc và Luật
# Nội dung thẻ (chỉ đọc; catalog = file lưu từ GET /api/catalog, mặc định data/catalog/seed-bundle.json):
npx tsx scripts/find-duplicate-cards.ts [catalog.json]    # lá trùng và gần trùng; cặp nam/nữ đối xứng đánh dấu ⇄
npx tsx scripts/audit-card-content.ts [catalog.json]      # bảng phân bố + lời khuyên: mức/sao lệch, hẹn giờ lệch chữ, lỗi chữ, chính tả, chữ dài, thiếu điều kiện trang phục, bậc sao mỏng
npx tsx scripts/check-content-fixes.ts [catalog.json] [--list] [--all] [--out=sau.json]   # thử gói sửa trên bản sao, in trước/sau
npx tsx scripts/build-card-art-boxes.ts [--check]         # khung cắt ảnh thẻ (mục 3.2j); --check chỉ báo ảnh thiếu khung
```

### 8.2. Đồng bộ Catalog & Backup / Restore
- Tạo snapshot local từ file backup: `npm run catalog:materialize -- C:\path\to\backup.todbackup.zip`
- Kéo catalog + ảnh mới nhất từ staging: `npm run catalog:pull` (hoặc truyền origin tùy chọn)
- Import/Restore cloud: `python scripts\import_catalog.py <file.todbackup.zip> --base-url <url> [--apply] [--replace]` (tự tạo snapshot `pre_restore` trước khi ghi đè).
- **Backup tự động**: Worker cron chạy `0 17 * * *` UTC (daily giữ 30 ngày, Chủ nhật giữ 12 tuần, hằng số `BACKUP_RETENTION` trong `backup.ts`). Mỗi mutation tăng `datasetRevision` và lưu before/after trong `catalog_revisions`. Ảnh mirror sang bucket backup trước khi commit metadata D1.
  - **Snapshot bản 2** (`schemaVersion: 2`, từ 30/11/2026) có thêm phần `accounts`: `couple_accounts`, `couple_catalogs`, `couple_assets`, `admin_audit_log` (và các bảng bán hàng khi có), kèm `checksums.accounts`. Không sao lưu phiên đăng nhập và bộ đếm sai PIN. Bản 1 vẫn đọc được.
  - Ảnh riêng của tài khoản: tải lên là ghi vào cả hai bucket; ảnh cũ chưa có bản sao (`couple_assets.backed_up_at IS NULL`) được chép dần, 100 ảnh mỗi lần chạy.
  - Mỗi lần chạy còn dọn bộ đếm sai PIN cũ hơn một ngày và phiên đăng nhập đã kết thúc hoặc bỏ không quá 180 ngày.
  - **Staging dùng D1 preview**, nên worker có `env.staging` riêng (`npm run cf:deploy:backup:staging`, chạy tên `true-or-dare-catalog-backup-staging`). Cấu hình mặc định vẫn sao lưu D1 production. Thử trên máy: `wrangler dev --config <bản sao cấu hình trỏ D1 local> --test-scheduled --persist-to <thư mục>` rồi gọi `/__scheduled?cron=0+17+*+*+*`.
- **CI/CD**: `.github/workflows/deploy-staging.yml` tự động chạy TypeScript check, test, build và deploy `staging.true-or-dare-couples.pages.dev` khi `main` có commit mới (dùng secrets `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`).

### 8.2a. Gói sửa nội dung thẻ (Admin → "Gói sửa nội dung", 02/12)
Nội dung lá nằm chủ yếu trên cloud (lá tự tạo, và bản sửa lá hệ thống **đè lên** nội dung trong code), nên sửa nội dung hàng loạt đi qua một gói sửa thay vì sửa code.
- **Gói sửa**: `data/content-fixes/<ngày>.json` (`ContentFixPack` trong `utils/contentFixes.ts`). Mỗi mục: mã lá, nhóm (trùng lặp / sao & mức / điều kiện / hẹn giờ / tư thế / chính tả / dọn chữ / lá mới), lý do, giá trị **trước** và **sau** của từng trường được đổi; mục `optional` chờ chủ dự án chọn. Trường sửa được: nội dung, gợi ý, loại, mức, phaseTag/heat, hẹn giờ (`null` = tắt), icon, hiệu ứng, sao, người chơi, điều kiện trang phục, nhóm và thứ tự tư thế.
- **Kiểm trước khi áp**: `scripts/check-content-fixes.ts` áp gói lên bản sao catalog trong máy và in trước/sau (trùng lặp, lời khuyên, bậc sao mỏng, bảng phân bố); `--out` ghi catalog sau gói cho `simulate-journey.ts --live`. `contentFixes.test.ts` kiểm gói hợp lệ, khớp seed, áp hai lần không đổi gì thêm.
- **Áp dụng**: chỉ tài khoản phát triển thấy mục này. Mỗi mục có trước/sau và ô tick (mặc định tick mục chưa áp dụng, trừ mục chờ chọn). Nút **"Sao lưu rồi áp dụng"**: tạo bản sao lưu R2 (`createCloudBackup`), tải catalog mới nhất, rồi lưu từng lá bằng đúng đường lưu của trình sửa lá (`saveCloudCard` / `deleteCloudCard`, kiểm revision; lá hệ thống lưu thành bản sửa chỉ gồm trường đã đổi, như `buildSystemCardEdit`). Gặp lỗi thì dừng, báo mục nào và mã bản sao lưu. Mọi thay đổi có trong "Lịch sử thay đổi" và hoàn tác được.
- **Trạng thái mục**: Chưa áp dụng · Đã có (bỏ qua, nên bấm lại không sao) · Lá đã đổi từ khi soạn (vẫn áp giá trị sau, panel hiện giá trị hiện tại để so) · Không thấy lá (bỏ qua).
- **Gói 02/12** (102 mục, soạn trên catalog staging r300; các mục cần chủ dự án quyết đã được chọn ngày 02/12, không còn mục chờ): 20 trùng lặp, 9 sao & mức, 4 điều kiện trang phục, 8 hẹn giờ, 29 tư thế (15 Have Sex về 10★, 10 lá Oral một người 10★ về 9★ như khi chơi, Eraser sang 69, "Tư thế dier" thành "Tư thế Gối bụng"), 3 chính tả, 19 dọn chữ, 10 lá mới (6 Sự thật + 4 Thử thách 5★, Nồng nhiệt, cả hai).
  - Đo trên bản sao: gần trùng cần xem 2 → 1 (cặp "thích nhất / sợ nhất trong tình yêu", giữ cả hai), lệch mức/sao 5 → 0, hẹn giờ lệch chữ 3 → 0, nhắc chỗ kín mà thiếu điều kiện trang phục 3 → 0, lỗi chữ 37 → 0, bậc sao mỏng 1 → 0, Sự thật 5★ 4 → 10 lá. Còn một lá ghi thời gian mà không hẹn giờ (`custom-…485313`, "đoán sai bị cù 10 giây"), đúng ý vì đó là giờ phạt.
  - Mô phỏng 800 ván: nhịp không đổi; 10 ván liền mỗi cặp: lá thường chưa gặp ở ván 5–6 tăng ~5 điểm (86 → 92%, 77 → 82%).
- **Gói 03/12** (57 mục, soạn trên catalog staging r402, tức sau gói 02/12; chủ dự án tự áp dụng trong Admin):
  - **5 sao & mức** cho lá mới của gói 02/12. Sao đặt theo số lượt rút mỗi ván so với số lá của từng bậc:
    - Sự thật "Ngoài phòng ngủ, nơi nào…": 4★.
    - Sự thật "Nếu có trọn một đêm không ai làm phiền…": Thân mật 3★.
    - Thử thách "Ngồi lên đùi…, hôn thật sâu": 4★.
    - Thử thách "Thoa kem dưỡng rồi mát-xa…": 4★.
    - Thử thách "viên đá lạnh dọc cổ và vai": Thân mật 3★.
    - Bốn lá Sự thật còn lại và lá "Cầm tay đối phương đặt lên nơi…" giữ 5★. Sự thật 5★ vẫn đủ 8 lá.
  - **1 chính tả**: `g-d-11` "Mát - xa" → "Mát-xa".
  - **3 dọn chữ** (lá thường dài trên 120 ký tự) và **48 lá Tư thế rút gọn** (dưới 150 ký tự). Bản rút gọn giữ ai ở đâu, làm gì và các bước chính, giữ tên tư thế trong gợi ý, giữ cách gọi kín đáo. Mỗi mục ghi "Rút gọn X → Y ký tự".
  - Vài lá đổi chi tiết cho an toàn hoặc kín đáo hơn, có ghi lý do trong mục:
    - Downward Dog: tay đặt lên lưng thay vì cổ.
    - Zeus: "khẽ đặt tay lên đầu".
    - Anaconda: không điều khiển đầu người kia.
    - Cradle: "hôn ngực".
    - Jackhammer: bỏ chi tiết tay trên mặt.
  - **Hai loại lời khuyên mới** trong `utils/deckAudit.ts`:
    - "Chính tả cần sửa" (`SPELLING_FIXES`; hiện có luật "Mát - xa / Mát xa" → "Mát-xa").
    - "Chữ dài" (`MAX_CARD_CHARS`: lá thường trên 120, lá Tư thế trên 150 ký tự).
  - Đo trên bản sao r402: cả 57 mục ở trạng thái Chưa áp dụng; chính tả 1 → 0, chữ dài 51 → 0, không bậc sao nào mỏng; áp lần hai thì cả 57 mục thành "Đã có".
  - `contentFixes.test.ts` kiểm các điều sau:
    - áp nối tiếp gói 02/12 rồi gói 03/12 lên seed;
    - gói 03/12 khớp catalog sau gói 02/12;
    - sau gói không lá nào quá giới hạn, không còn lỗi chính tả hay lệch mức/sao;
    - mức và sao của 10 lá mới đúng như trên.

### 8.2b. Tài khoản, đăng nhập và quyền Admin (`functions/_shared/`)
- **Phiên đăng nhập** (`sessions.ts`): cookie `tod_couple_session` chứa token ngẫu nhiên 32 byte; D1 chỉ giữ `SHA-256("tod-session:" + token)` trong `couple_sessions` cùng loại máy dạng thô ("iPhone · Safari"), lúc tạo và lần dùng gần nhất. Hết hạn sau 180 ngày không dùng.
  - Cookie cũ `tod_couple_id` (chứa thẳng mã tài khoản) được nhận một lần rồi đổi sang token, đến hết 31/01/2027.
  - App gửi `x-tod-client: app`, nhận `sessionToken` trong body và gửi lại bằng `Authorization: Bearer`.
- **Chống đoán PIN** (`loginGuard.ts`, hàm thuần có test):
  - Một máy (cookie `tod_device_id`) sai 5 lần thì riêng máy đó bị khóa 15 phút.
  - Một tên sai từ 10 lần trong một giờ (cộng mọi máy) thì mỗi lần thử phải chờ 30 giây, từ 30 lần chờ 5 phút. Máy từng đăng nhập tài khoản đó không phải chờ.
  - Tên không có và PIN sai trả cùng một lỗi `INVALID_CREDENTIALS`, và được đếm như nhau.
  - Đăng ký: tối đa 5 tài khoản mỗi giờ trên một máy.
- **Tên tài khoản không phân biệt hoa thường, kể cả chữ có dấu** (`coupleName.ts`): `COLLATE NOCASE` của SQLite chỉ gộp A–Z, nên mọi tra cứu dùng cột `name_key` (NFC, một dấu cách, chữ thường). Tài khoản cũ được điền `name_key` dần khi API khởi động. Bộ đếm sai PIN cũng lưu theo khóa này.
- **Xóa tài khoản** (`accountDeletion.ts`): người chơi tự xóa bằng `POST /api/couple/account/delete` (cần PIN), hoặc Admin xóa. Ảnh dưới `couple-assets/<id>/` bị xóa ở cả hai bucket, rồi mọi dòng của tài khoản bị xóa trong một batch, dòng `couple_accounts` sau cùng. Test kiểm rằng mọi bảng `couple_*` đều có trong danh sách xóa.
- **Admin, mục Tài khoản** (`adminAccounts.ts`, `AdminAccounts.tsx`):
  - Số liệu: tổng, mới, hoạt động, đăng nhập và sai PIN theo ngày (giờ Việt Nam, bảng `account_stats_daily`).
  - Danh sách, tìm theo tên, chi tiết tài khoản.
  - Thao tác: khóa/mở khóa (khóa là thu hồi mọi phiên), đăng xuất mọi máy, PIN tạm 6 số (chỉ hiện một lần, lần đăng nhập sau bị nhắc đổi qua `mustChangePin`), gỡ khóa nhập sai, đổi tên, ghi chú, xóa.
  - Mọi thao tác ghi vào `admin_audit_log` trong cùng batch, kèm email Cloudflare Access của người làm. Không bao giờ ghi PIN tạm.
  - **Ranh giới riêng tư**: trang Admin chỉ hiện con số. Không hiện lá đã mở, lịch sử chơi, nội dung lá tự viết hay ảnh riêng.
- **Lỗi của handler về đúng chỗ**: `onRequest` trong `functions/api/[[path]].ts` dùng `return await` cho mọi handler. Trước đây một handler ném lỗi (body quá lớn, JSON hỏng) thoát khỏi `catch` và trả trang 500 trống thay vì 413/400 có thông báo. `sync-unlocked` nhận body tối đa 400 KB.
- **Bảng mới**: API tự tạo bảng và thêm cột khi thiếu (`coupleSchema.ts`), vì CI không chạy migration D1. `migrations/0005_release_and_rotation.sql` có cùng các bảng cho môi trường local; một test báo khi hai nơi lệch nhau.

### 8.2c. Số liệu ẩn danh và chính sách
- **Báo cáo một ván** (`src/utils/playMetrics.ts`, dùng chung với app):
  - Gồm kiểu chơi, độ dài ván, cách kết thúc, số phút làm tròn 5, và với mỗi lá đã gặp: mở, hoàn thành, bỏ qua, đổi, thích, không hợp, báo lỗi (0/1).
  - Không có tên, tài khoản hay nội dung lá; lá tự viết không bao giờ gửi đi.
  - Server (`POST /api/metrics`, `metrics.ts`) kiểm tra báo cáo, giới hạn 30 báo cáo mỗi giờ mỗi máy, rồi cộng dồn vào `game_stats_daily`, `game_minutes_daily` và `card_stats_daily`. Mã máy không được lưu cùng số liệu.
  - Admin, mục **Số liệu**: số ván, thời lượng trung vị, cách kết thúc, kiểu chơi, bảng lá xếp theo tỉ lệ bỏ qua.
  - **Web gửi khi nào** (`App.tsx` → `sendPlayReport.ts`, bằng `navigator.sendBeacon`, hỏng thì `fetch` có `keepalive`):
    - Mỗi ván gửi một lần, khi ván kết thúc. Báo cáo được lập sau lần vẽ lại kết thúc ván, nên có cả lá cuối.
    - Ván bị bỏ được gửi với cách kết thúc `abandoned`. Có ba trường hợp: "Bỏ ván, chơi lại" giữa ván, bấm "Bỏ" ván đã lưu ở màn đầu, và bắt đầu ván mới hay đăng xuất khi còn ván lưu. Ván lưu được tính tới lúc lưu cuối (`savedAt`).
    - Không gửi khi: ván chưa có lá nào, đang ở chế độ Admin, hoặc công tắc **"Gửi số liệu ẩn danh"** trong Thiết lập đã tắt (khóa `tod_couples_metrics_off` trên máy, mặc định bật).
    - Lá riêng của tài khoản và mọi lá không có trong catalog chung bị lọc trước khi gửi.
    - "Thích" chỉ tính lá được thả tim trong chính ván đó.
- **Góp ý từng lá** (`cardFeedback.ts`, lưu trên máy ở khóa `tod_couples_card_feedback`):
  - Nút "⋯" trên dòng "Anh thực hiện" của lá đã mở có hai lựa chọn: "Không hợp với tụi mình" và "Lá này có lỗi". Bấm lại lựa chọn đang chọn là bỏ.
  - Hộp "Bỏ qua lượt này?" cũng có nút "Không hợp với tụi mình".
  - Lá "không hợp" vẫn còn trong bộ, nhưng nặng `AVOIDED_CARD_WEIGHT` (0,05) khi rút, ở lá thường, lá Tư thế và ba lá Have Sex úp. Không lựa chọn nào làm bộ bài trống.
  - Cả hai loại góp ý đi vào báo cáo của ván (cột không hợp, báo lỗi).
- **Quyền riêng tư và điều khoản** (`src/data/legalText.ts`, dùng chung với app):
  - Web: hộp thoại mở từ màn đăng nhập và từ Luật, và hai trang `/rieng-tu`, `/dieu-khoan` (`main.tsx` hiện `LegalPage` thay cho App).
  - App: mở trong Luật.
  - `LEGAL_DRAFT` đã tắt ngày 30/11 sau khi chủ dự án đọc lại; bật lại thì hiện dòng "Bản nháp". `LEGAL_CONTACT` là email chủ dự án đưa ngày 30/11.
  - `legalText.test.ts` kiểm tra thời gian giữ ghi trong chính sách khớp với code: sao lưu 30 ngày và 12 tuần, phiên 180 ngày.

### 8.3. Bảo mật nội dung thẻ & Tối ưu hiệu năng
- **Bảo mật nội dung thẻ 2 lớp**:
  1. *DOM Content Guard*: Khi `isRevealed === false`, không đưa `card.content`, `hint`, `icon` vào DOM/React tree để ngăn xem trước qua DevTools.
  2. *Bundle Obfuscation*: Production build chỉ làm rối tệp `card-data` (dữ liệu thẻ và các hàm chạy lúc nạp thẻ) bằng `javascript-obfuscator` (`stringArray`, base64). Đổi tên hoặc chuyển các tệp này phải sửa `CARD_DATA_MODULES` trong `vite.config.ts`; thiếu tệp thì build báo lỗi.
- **Nguyên tắc tối ưu hiệu năng**:
  - Gộp tính toán rút bài qua `getJourneyDrawAnalysis` (tránh lọc candidate pool 2 lần); chỉ gọi `getLuxuryDrawProbabilities` khi đang ở pha `position`.
  - Ổn định reference (`useMemo` cho `allCards`, `availableCards`, `journeySelectionOptions`) và bỏ qua `setState` khi polling trả về cùng `datasetRevision`.
  - Tách render boundary cho các state cập nhật tần suất cao (`PlayerOutfitStatus`) để không re-render toàn bộ `GameTable`; bàn chơi chia thành `src/components/game/*`.
  - Viền và ánh sáng của lá chỉ dùng `opacity`/`transform` (không `mask`, `filter` hay bóng động); hiệu ứng lặp dừng khi mở hộp thoại.
  - **Mọi chuyển động trong ván chạy trên GPU**, không tính bằng JavaScript từng khung hình: xáo và lật bằng CSS (`.table-deck`, `.table-card__flip`); lá bay, dải "Đến lượt…", thông báo dùng **chuỗi `transform` trọn vẹn** của motion (không tách `x`/`y`/`scale`/`rotate`); thanh tiến trình trượt bằng `translateX`; đổi lượt chỉ làm hiện/mờ lớp phủ của bảng nhân vật.
  - **Nhân vật** thở và đung đưa bằng cách di chuyển cả hình (`.outfit-figure__sway`, `.outfit-figure__svg`); chớp mắt, gió tóc, lấp lánh là hoạt hình ngắn theo nhịp (`useFigureLife`). Hoạt hình lặp vô hạn bên trong SVG làm trình duyệt vẽ lại cả hình ở mọi khung (~3,5 ms/khung). SVG chỉ dựng lại khi quần áo thay đổi (`useMemo`).
  - **Không dùng trong ván**: `conic-gradient`, màu chuyển trên chấm nhỏ, `backdrop-filter` trên thanh cố định, `filter` mờ/đổ bóng trên thứ đang chuyển động. Lần đầu gặp kiểu vẽ lạ, GPU phải dựng chương trình mới và màn hình đứng 0,4–0,9 giây.
  - Một hoạt hình CSS đã chạy xong vẫn chiếm thuộc tính của nó và đẩy `transition` sau đó khỏi GPU, nên hiệu ứng xuất hiện của bộ bài dùng `@starting-style`.
  - Nhả focus khỏi nút sắp bị gỡ (`releaseActionFocus`) để trình duyệt không phải tính bố cục giữa chừng.
  - Thiết bị âm thanh được mở sau cú chạm đầu tiên (`soundEngine.warmUp`) thay vì ngay trong lần rút bài đầu; đang tắt tiếng thì không mở.
  - **Hộp thoại** hiện và tắt theo một chuyển động chung (`dialogPanelMotion` trong `motionTokens.ts`). `useDialogFocus` bù độ rộng thanh cuộn khi khóa cuộn, và đọc độ rộng đó qua `ResizeObserver` để không buộc tính bố cục.
  - Đo ngày 25/11/2026 (trình duyệt mới, 1440×900): ba vòng xen kẽ với bản staging e09373c, khung hình/giây lúc rút 102–106 (staging 92–97), lúc hoàn thành 103–104 (96–99).
  - **Tách tệp khi build** (`vite.config.ts`): React và motion nằm trong `vendor` (ít đổi nên trình duyệt giữ lâu), dữ liệu thẻ trong `card-data` (tệp duy nhất bị làm rối). Đo ngày 29/11/2026 so với 53b4dce: JS tải lần đầu 418 → 263 KB (gzip, −37%); bấm "Rút bài" xử lý trong 5–7 ms (trước 75–86 ms vì React cũng bị làm rối); khung hình/giây lúc rút 98–111 (trước 96–99), lúc hoàn thành 100–108 (trước 94–102). Lượt rút đầu tiên của một trình duyệt mới vẫn có thể khựng 0,1–0,8 giây (trình duyệt dựng hiệu ứng lần đầu).
  - Đo ngày 02/12/2026 bằng bot chơi trọn ván, không chụp ảnh, không chạy gì khác (Chrome headless, không GPU), sau khi có thẻ phép: 1366×768 có 28.936 khung, dài nhất 233 ms, 2 khung trên 200 ms; 390×844 có 23.429 khung, dài nhất 292 ms, 4 khung trên 200 ms (đều lúc hộp thoại mở, nền mờ phía sau tốn công vẽ khi không có GPU). Mọi khung trên 200 ms có script ≈0 ms và tính bố cục ≤4 ms. Khung 817 ms đo trước đó, và các khung 200–450 ms khi bot chụp ảnh, là do chính việc chụp ảnh.

---

## 9. Bộ Thẻ Mở Rộng & Khung Thẻ Chờ Nội Dung (`src/data/expansionCards.ts`)

### 9.1. Lá cởi đồ hoàn chỉnh (9 lá, chơi được ngay)
Bổ sung để mọi món đồ được cởi bằng lá bài thật, không chỉ dựa vào dải "Kèm theo":

| Sao | Lá | Đối tượng cởi | Cường độ |
| :---: | :--- | :--- | :---: |
| 2★ | `x-cloth-2-01`, `x-cloth-2-03` | Đối phương | C1 |
| 2★ | `x-cloth-2-02` | Tự cởi | C1 |
| 3★ | `x-cloth-3-01` | Cả hai (mỗi người 1 món) | C2 |
| 3★ | `x-cloth-3-02` / `x-cloth-3-03` / `x-cloth-3-04` | Đối phương / Tự cởi / Cả hai | C3 |
| 4★ | `x-cloth-4-01` / `x-cloth-4-02` | Đối phương / Tự cởi | C4 |

### 9.2. Khung thẻ (64 khung — Admin chỉ cần viết nội dung và thêm ảnh)
- Mỗi khung đã có sẵn **bộ bài, loại thẻ, mức độ, số sao, lượt Nam/Nữ, nhóm tư thế, biểu tượng**. Nội dung bắt đầu bằng `[KHUNG]` kèm gợi ý hướng viết.
- Khung **không bao giờ xuất hiện với người chơi** (`withoutCardFrames`) cho tới khi Admin sửa nội dung (xóa `[KHUNG]`). Trong Admin, tab **"▢ Khung chưa điền"** liệt kê các khung còn trống.
- **Standard (47 khung)**: Dare 1★ (4 cả hai / 4 nam / 4 nữ), Dare 2★ (1 / 4 / 4), Dare 3★ (2 / 5 / 5), Dare 4★ (0 / 2 / 2), Truth 1★ dạng "đoán ý người ấy" (10 cả hai).
- **Tư thế (17 khung)**: Oral cùng nhau 6★×2, 7★×2, 8★×1 · Oral (nam làm) 6★×2, 7★×1, 8★×1 · Oral (nữ làm) 7★×2, 8★×1, 9★×1 · Hand (nam làm) 6★×1, 7★×1, 8★×2. Ghi tên tư thế vào ô Gợi ý, mô tả 2–3 bước ngắn và thêm ảnh minh họa.

### 9.3. Bộ thẻ riêng của tài khoản (Bộ sưu tập)
- Người chơi đã đăng nhập có thể **thêm thẻ riêng** (kèm ảnh lưu riêng tư), **sửa thẻ của mình**, **xóa thẻ chung khỏi bộ của mình**, xem lại và **khôi phục** từng thẻ đã xóa.
- Số cột của lưới theo **bề rộng của chính lưới** (container query: 2 / 3 / 4 cột), vì trang Admin có thanh bên. Mỗi ô là khuôn thẻ chung (mục 3.2j): khung 11:15, ô ảnh 40%, chữ dài mờ dần ở đáy.
- Nút **"Khôi phục bộ thẻ mặc định"** (có xác nhận) đưa bộ thẻ về như ban đầu nhưng giữ tiến trình thẻ đã mở.
- Thay đổi của một tài khoản không ảnh hưởng tài khoản khác hay catalog chung.

### 9.4. Lá Tư thế còn thiếu ảnh (02/12)
Các lá này hiện biểu tượng nét của nhóm lá thay cho ảnh (mục 3.2l; trước 17/12 là huy hiệu ✦) và vẫn rút được (chủ dự án chọn ngày 02/12). Chủ dự án thêm ảnh trong Admin khi có:
- 15 lá khung đã có nội dung nhưng chưa có ảnh: Oral cùng lúc (69) 4 lá, Oral một người 7 lá, Hand 4 lá.
- Trong đó có `x-frame-pos-oral-both-6-02`: gói sửa 02/12 viết lại lá này thành tư thế Edge 69, để khác lá `-6-01` (nằm nghiêng).
- Nhóm Oral cùng lúc (69) vẫn 8 lá sau gói sửa: xoá lá trùng `-7-02` (vốn xếp nhầm nhóm) và chuyển Eraser (`custom-…401588`) vào nhóm này. Thêm tư thế 69 mới cần ảnh của chủ dự án trước.
