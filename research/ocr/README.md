# OCR giáo trình tiếng Việt: thử nghiệm trước khi thay mô hình

Ứng dụng hiện lấy vùng chữ từ ML Kit trên thiết bị. Thư mục này cung cấp công cụ
đánh giá và pilot VietOCR, **chưa có kết quả chứng minh mô hình mới tốt hơn**.
Không có dữ liệu sinh viên, ảnh giáo trình hay trọng số mô hình được đưa vào repo.

## Hai phép thử khác nhau

- Toàn trang: dùng cùng ảnh và bản chép đúng để đo phát hiện chữ, thứ tự đọc và nhận dạng.
- Dòng đã cắt: dùng cùng ảnh từng dòng để so sánh riêng bộ nhận dạng. `run_vietocr.py`
  chỉ thực hiện phép thử này. Không so điểm của dòng cắt thủ công với điểm toàn trang
  rồi kết luận mô hình tốt hơn. VietOCR cần bộ phát hiện dòng nếu tích hợp toàn trang.

## Dữ liệu

Khảo sát 20–30 trang chữ in một cột trước; số này là pilot, không phải cam kết đủ
để huấn luyện hoặc chứng minh tính tổng quát. Chép đáp án độc lập và kiểm tra thủ công.
Giữ dấu, hoa/thường. Phân nhóm ảnh rõ, chữ nhỏ, nghiêng, thiếu sáng. Tách train/validation/test
theo **tài liệu**, không chia các dòng của cùng trang sang cả train và test.

Manifest JSONL (mỗi dòng một mẫu; đường dẫn ảnh tương đối với manifest):

```json
{"id":"book-a-p1-line1","image":"crops/line1.jpg","reference":"Hệ quản trị cơ sở dữ liệu"}
```

Prediction JSONL từ mỗi engine:

```json
{"id":"book-a-p1-line1","text":"Hệ quản tri cơ sở dữ liệu","elapsedMs":120,"engine":"ten-model"}
```

Ví dụ trên chỉ mô tả định dạng, không phải kết quả chạy mô hình.

## Chấm kết quả, không cần cài thêm thư viện

```bash
python3 research/ocr/evaluate.py research/ocr/data/test.jsonl research/ocr/results/baseline.jsonl
python3 -m unittest discover -s research/ocr -p 'test_*.py'
```

CER/WER được tính từ tổng lỗi chia tổng ký tự/từ tham chiếu; chuẩn hóa Unicode NFC
và khoảng trắng, không bỏ dấu hay chuyển thành chữ thường. Thiếu prediction được
tính là xóa hết nội dung, ID trùng/thừa bị báo lỗi. CER có thể lớn hơn 1 vì lỗi chèn.
`meanElapsedMs` chỉ tính các mẫu có thời gian, không bao gồm thời gian nạp mô hình.
Phải ghi phần cứng, engine, phiên bản, checksum trọng số, cold/warm run và chất lượng
ảnh đầu vào trong báo cáo. Không so tốc độ giữa hai máy khác cấu hình mà bỏ qua yếu tố đó.

## Pilot VietOCR (tùy chọn, chạy riêng ngoài Expo)

Tham khảo [VietOCR](https://github.com/pbcquoc/vietocr) và
[notebook chính thức](https://github.com/pbcquoc/vietocr/blob/master/vietocr_gettingstart.ipynb).
Cần Python 3.11+ cho script pilot. Tạo môi trường riêng, cài VietOCR theo tài liệu
và kiểm tra PyTorch phù hợp CPU/GPU. Dependency Python không thay đổi package của Expo.

```bash
python3 -m venv research/ocr/.venv
research/ocr/.venv/bin/python -m pip install vietocr
```

Chuẩn bị config YAML **đầy đủ đã gộp base config** và trọng số tương ứng từ repo/tác giả.
Script yêu cầu file cục bộ, không tự chọn hoặc tải một model khác. Chỉ dùng checkpoint
từ nguồn tin cậy. Có thể lấy config qua `Cfg.load_config_from_name(...)` rồi `config.save(...)`
theo API của VietOCR khi chuẩn bị môi trường; bước đó cần mạng.

```bash
research/ocr/.venv/bin/python research/ocr/run_vietocr.py \
  research/ocr/data/test-lines.jsonl research/ocr/results/vietocr-lines.jsonl \
  --config research/ocr/models/config.yml --weights research/ocr/models/weights.pth
```

Tạo thư mục results trước khi chạy. Lệnh chỉ đọc ảnh đã cắt dòng, xuất văn bản và
thời gian từng dòng; không tự đánh giá độ đúng hoặc cung cấp tọa độ toàn trang.
Config và weights được ghi checksum; output cũ không bị ghi đè. Khóa phiên bản
môi trường đã chạy thành công bằng `pip freeze` để tái lập thí nghiệm.

## Điều kiện chọn mô hình

So baseline với candidate trên cùng tập test chưa dùng để chọn tham số. Báo cáo
CER theo nhóm ảnh và toàn bộ tập, độ trễ, số vùng bỏ sót và thời gian hiệu đính.
Chỉ thay OCR sản phẩm khi có bằng chứng phù hợp. Hiện chưa bật phân loại tự động
"OCR sai" theo confidence: cần đánh giá ngưỡng trên validation trước; điểm mô hình
không phải xác suất đã được hiệu chuẩn.
