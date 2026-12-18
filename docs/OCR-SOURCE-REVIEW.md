# Đối chiếu nguồn theo vùng ảnh

## Cách thử trên ứng dụng

1. Build lại native app vì module `LearnAccessNative` có API mới `recognizeRegions`.
   Expo Go và APK cũ vẫn có thể dùng đường OCR dự phòng nhưng không có vùng ảnh.
2. Nhập mới một ảnh giáo trình in tiếng Việt, ưu tiên một cột. Ảnh được chuẩn hóa
   JPEG 0.9, cạnh dài tối đa 2048 px, không phóng to ảnh nhỏ. Ảnh nguồn trong app
   là bản đã chuẩn hóa này; ảnh đầu vào trên máy người dùng không bị ghi đè.
3. Sau OCR, mở **Văn bản → Đối chiếu từng đoạn** hoặc **Đối chiếu ảnh** ở một đoạn.
4. Kiểm tra vùng ảnh đang tô xanh, chọn **Toàn trang** nếu cần ngữ cảnh. Sửa chữ,
   chọn **Lưu và xác nhận đã kiểm tra**. Với chữ đã đúng, chọn **Xác nhận đã kiểm tra**.
5. Bản OCR ban đầu được giữ. Đóng/mở tài liệu để kiểm tra văn bản sửa, tọa độ và
   trạng thái hiệu đính vẫn còn. Không chuyển đoạn khi còn sửa chưa lưu; dùng Hủy sửa.
6. Tạo tóm tắt rồi bấm **Đối chiếu nguồn** dưới một ý hoặc thuật ngữ. Hộp đối chiếu
   mở đúng block và đúng trang. Tổng quan không có citation nên không được gán vùng giả.
7. Chọn **Nghe đoạn này**. Tab Nghe tô vùng nguồn của đoạn đang chọn. Chạm vùng khác
   trong chế độ Bản gốc để chuyển đọc từ đoạn đó. Tóm tắt có nhiều nguồn hiển thị
   các trang tương ứng; chạm vùng để đối chiếu. TTS vẫn là foreground như trước.
8. Sửa nội dung nguồn khi đã có AI: hiện thông báo AI thuộc phiên bản cũ, ngừng
   giọng đang đọc, chặn nghe tóm tắt/ôn tập cũ và không đưa AI cũ vào bản xuất PDF.
   Bản tóm tắt cũ vẫn có thể xem với cảnh báo. Ghi chú, highlight và xác nhận kiểm
   tra không thay đổi phiên bản văn bản nguồn.

## Hợp đồng dữ liệu

- `Block.bbox`: `{x, y, width, height}` chuẩn hóa 0–1 trên ảnh đứng đúng chiều,
  không dùng tọa độ màn hình. UI đổi sang kích thước hiển thị; phóng vùng không sửa ảnh.
- `Page.imageWidth/imageHeight/ocrEngine`: thông tin ảnh và engine dùng nhận dạng.
- `Block.reviewedAt`: thời điểm người dùng xác nhận. Không phải điểm chất lượng AI.
- `Block.original`: kết quả OCR ban đầu; `text`: nội dung hiện dùng để học.
- `Block.confidence`: tùy chọn cho engine cung cấp điểm. Native hiện không trả
  score cấp block; không tự tạo số giả hoặc ngưỡng để gắn nhãn "sai".
- JSON aggregate hiện có lưu và đồng bộ các trường mới, không đổi schema SQL.
- Chỉnh văn bản giữ ID nguồn và bbox; phiên bản tăng và trạng thái đã kiểm tra bị
  thu hồi, trừ khi người dùng xác nhận ngay trong luồng hiệu đính.
- Tài liệu cũ, văn bản nhập tay, OCR Gemini hoặc native cũ không có bbox vẫn đọc,
  sửa và nghe được. UI giải thích khi không có tọa độ hoặc ảnh chưa tải về máy.
  Không tự OCR lại tài liệu cũ vì có thể phá liên kết citation và sửa thủ công.

## Kiểm thử tự động

```bash
npm run lint
npm run typecheck
npm test -- --watch=false
python3 -m unittest discover -s research/ocr -p 'test_*.py'
./node_modules/.bin/playwright test --config tests/e2e/playwright.config.ts
```

Test trình duyệt dùng ảnh SVG giả lập và localStorage trong browser context riêng,
không gọi dịch vụ AI và không đo độ chính xác OCR. Nó kiểm tra luồng citation → vùng
ảnh → sửa → lưu → cảnh báo AI cũ → mở lại. Web không thay cho kiểm thử native.

## Nghiệm thu còn cần trên Android/iPhone

- Build module, chụp ảnh dọc/ngang/EXIF xoay; khung phải khớp sau xoay thiết bị.
- Tắt mạng, đọc bằng ML Kit; thử cả ảnh không có chữ và PDF 1–5 trang.
- Giọng tiếng Việt trên máy thật, nút dừng/chuyển đoạn, rời màn hình và sửa khi đang đọc.
- Kiểm tra bàn phím, cỡ chữ hệ thống lớn, TalkBack/VoiceOver và hộp thoại ở màn hình nhỏ.
- Đồng bộ hai thiết bị: ảnh tải về phải khớp vùng, conflict không ghi đè bản sửa mới.
- Ảnh gốc hỏng/thiếu, tài liệu nhập tay và APK cũ phải có trạng thái dự phòng rõ ràng.

## Phần nghiên cứu deep learning

Xem [research/ocr/README.md](../research/ocr/README.md): bộ chấm CER/WER và script pilot
VietOCR trên dòng đã cắt. Chưa tải trọng số, chưa fine-tune, chưa chọn candidate thay
ML Kit và chưa có số liệu trên giáo trình thật. Phải thu thập dữ liệu và chạy cùng
điều kiện trước khi kết luận mô hình mới tốt hơn. Tính năng vùng ảnh hiện sử dụng
ML Kit sẵn có; không được báo cáo là kết quả huấn luyện mô hình mới.
