<div align="center">

# 🗺️ Bản đồ Liquid Glass

Bản đồ web thử nghiệm: tìm địa điểm, chỉ đường từng bước và giao diện kính mờ.<br/>
Chạy hoàn toàn trên trình duyệt, không cần máy chủ riêng, không cần khoá API.

[![Giấy phép: MIT](https://img.shields.io/badge/gi%E1%BA%A5y%20ph%C3%A9p-MIT-blue.svg)](LICENSE)
[![Trạng thái: thử nghiệm](https://img.shields.io/badge/tr%E1%BA%A1ng%20th%C3%A1i-th%E1%BB%AD%20nghi%E1%BB%87m-orange.svg)](#)
[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f.svg)](https://ashtonluk.github.io/numap/)

**[🌐 Xem demo trực tiếp](https://ashtonluk.github.io/numap/)** · [🐞 Báo lỗi](https://github.com/ashtonluk/numap/issues) · [📄 Ghi nguồn](CREDITS.md)

</div>

> [!WARNING]
> **Đây là bản thử nghiệm.** Không dành cho môi trường production và không đảm bảo độ chính xác của tuyến đường.

## 📸 Ảnh chụp màn hình

<table>
  <tr>
    <td><img src="docs/screenshots/tong-quan.jpg" width="440" alt="Tổng quan bản đồ, có Hoàng Sa và Trường Sa"></td>
    <td><img src="docs/screenshots/chi-duong-tung-buoc.jpg" width="440" alt="Chỉ đường và danh sách bước rẽ"></td>
  </tr>
  <tr>
    <td align="center"><sub>Tổng quan, có Hoàng Sa và Trường Sa trong khung nhìn</sub></td>
    <td align="center"><sub>Chỉ đường và danh sách bước rẽ bằng tiếng Việt</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/ve-tinh.jpg" width="440" alt="Ảnh vệ tinh với ghi nguồn Esri"></td>
    <td><img src="docs/screenshots/thu-gon.jpg" width="440" alt="Bảng đã thu gọn"></td>
  </tr>
  <tr>
    <td align="center"><sub>Ảnh vệ tinh, ghi nguồn đổi theo lớp đang xem</sub></td>
    <td align="center"><sub>Thu gọn bảng để bản đồ rộng hơn</sub></td>
  </tr>
</table>

## ✨ Tính năng

- 🔎 **Tìm địa điểm ở Việt Nam**: gợi ý ngay khi gõ, nhấn Enter để chọn gợi ý đầu tiên
- 🧭 **Chỉ đường** xe máy, ô tô, đi bộ, có **hướng dẫn từng bước bằng tiếng Việt**. Bấm một bước để bay tới điểm đó
- 📍 **Chọn điểm** bằng cách bấm lên bản đồ hoặc dùng vị trí hiện tại (GPS)
- 🛰️ **Ảnh vệ tinh** (Esri), bật hoặc tắt bằng một nút. Ghi nguồn tự đổi theo lớp đang xem
- 📐 **Thu gọn bảng** để xem bản đồ rộng hơn, bấm lại để mở
- 🇻🇳 **Hoàng Sa và Trường Sa** được thể hiện là một phần lãnh thổ Việt Nam
- 🪟 **Giao diện kính mờ** làm bằng CSS, thích ứng điện thoại, tôn trọng cài đặt giảm trong suốt và giảm chuyển động

## 🏗️ Kiến trúc

Ứng dụng là trang tĩnh, không có máy chủ riêng. Trình duyệt gọi trực tiếp các dịch vụ mở:

```mermaid
flowchart LR
    U(["Người dùng"]) --> APP["Trang tĩnh<br/>index.html · js/app.js · css/glass.css"]
    APP -- "kiểu bản đồ" --> OFM["OpenFreeMap<br/>tiles.openfreemap.org"]
    APP -- "tìm địa điểm" --> PH["Photon<br/>photon.komoot.io"]
    APP -- "chỉ đường" --> VH["Valhalla<br/>valhalla1.openstreetmap.de"]
    APP -- "ảnh vệ tinh" --> ES["Esri World Imagery"]
    OFM --> OSM[("OpenStreetMap")]
    PH --> OSM
    VH --> OSM
```

Luồng một lần chỉ đường:

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant A as Ứng dụng
    participant P as Photon
    participant V as Valhalla
    U->>A: Nhập điểm đi và điểm đến
    A->>P: Tìm địa điểm
    P-->>A: Gợi ý (GeoJSON)
    U->>A: Chọn gợi ý, bấm Chỉ đường
    A->>V: POST /route (costing, vi-VN)
    V-->>A: Tuyến (polyline6) và các bước rẽ
    A-->>U: Vẽ tuyến, hiện quãng đường và từng bước
```

## 🚀 Chạy trên máy

Cần Python 3 hoặc một máy chủ tĩnh bất kỳ.

```bash
git clone https://github.com/ashtonluk/numap.git
cd numap
python3 -m http.server 8080 --bind 127.0.0.1
```

Mở <http://localhost:8080>. Trên macOS, bạn có thể bấm đúp `Chay-ban-do.command`: script tự tắt tiến trình cũ đang giữ cổng 8080, khởi động máy chủ và mở trình duyệt.

> [!NOTE]
> Định vị (GPS) chỉ hoạt động trên `localhost` hoặc HTTPS.

## 📁 Cấu trúc thư mục

```
index.html            khung trang
css/glass.css         hiệu ứng liquid glass
js/app.js             bản đồ, tìm kiếm, chỉ đường
docs/screenshots/     ảnh chụp màn hình cho README
Chay-ban-do.command   chạy trên macOS bằng cách bấm đúp
CREDITS.md            nguồn dữ liệu, thư viện và giấy phép
LICENSE               giấy phép MIT của mã nguồn
```

## 🌐 Dịch vụ bên thứ ba

| Chức năng | Dịch vụ | Ghi chú |
|---|---|---|
| Nền bản đồ | [OpenFreeMap](https://openfreemap.org/) | Miễn phí, không cần khoá API |
| Tìm địa điểm | [Photon](https://photon.komoot.io/) (Komoot) | Dịch vụ công cộng, dùng hợp lý |
| Chỉ đường | [Valhalla](https://valhalla1.openstreetmap.de/) (OpenStreetMap Deutschland) | Hướng dẫn tiếng Việt; đi bộ tối đa 100 km |
| Ảnh vệ tinh | Esri World Imagery | Theo điều khoản của Esri, chỉ dùng cho thử nghiệm |

Các dịch vụ này không dành cho lưu lượng lớn. Nếu đưa vào sản phẩm thật, bạn cần tự host Photon, Valhalla và máy chủ tile. Ứng dụng không lưu dữ liệu người dùng; các dịch vụ bên thứ ba có chính sách riêng.

Tuyến đường được tính với chi phí phạt khi vượt biên giới, nên chỉ đường trong Việt Nam không đi qua Lào hay Campuchia. Dự án được thiết kế cho Việt Nam.

## ⚠️ Giới hạn đã biết

- Hướng dẫn rẽ được tạo tự động từ OpenStreetMap và Valhalla. Đường mới hoặc đường nhỏ có thể thiếu hoặc sai, và không thay thế biển báo thực tế.
- Dữ liệu đường lấy từ OpenStreetMap, nên đường mới hoặc đường cấm có thể chưa được cập nhật.
- Hiệu năng phụ thuộc vào máy và mạng. Trên máy yếu, zoom có thể giật.
- Khi zoom vào khu vực mới, có thể thoáng thấy vùng trắng trong lúc tile đang tải.

## 🤝 Đóng góp

Mọi góp ý hoặc báo lỗi, vui lòng mở một [Issue](https://github.com/ashtonluk/numap/issues).

## 📄 Ghi nguồn và giấy phép

- Nguồn dữ liệu, thư viện và giấy phép đầy đủ: xem [CREDITS.md](CREDITS.md).
- Ghi nguồn bắt buộc được hiển thị ở góc dưới bên phải bản đồ.
- Mã nguồn theo [giấy phép MIT](LICENSE), © 2026 ashtonluk. Dữ liệu OpenStreetMap theo ODbL 1.0.

## 🙏 Lời cảm ơn

- Cộng đồng [OpenStreetMap](https://www.openstreetmap.org/), nguồn dữ liệu bản đồ.
- [OpenMapTiles](https://openmaptiles.org/) và [OpenFreeMap](https://openfreemap.org/), lược đồ tile và máy chủ tile.
- [MapLibre GL JS](https://maplibre.org/), thư viện hiển thị bản đồ.
- [Komoot](https://komoot.com/) (Photon), [Valhalla](https://github.com/valhalla/valhalla) và OpenStreetMap Deutschland, tìm kiếm và chỉ đường.
- Esri, ảnh vệ tinh. Be Vietnam Pro, phông chữ.
- Phong cách Liquid Glass lấy cảm hứng từ ngôn ngữ thiết kế của Apple. Dự án không dùng tài nguyên của Apple.
