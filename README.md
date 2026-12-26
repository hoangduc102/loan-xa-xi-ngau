# Loạn Xạ Xí Ngầu

Game đối kháng dễ thương chơi trên trình duyệt. Luật chơi, nhân vật và phím bấm: [MO-TA-GAME.md](MO-TA-GAME.md).

## Chạy

```
npm install
npm run dev
```

Mở http://localhost:5173. Thêm `?2d` vào cuối link để ép dùng map 2D.

- `npm run build` tạo bản tĩnh trong `dist/`, đưa lên host tĩnh nào cũng chạy.
- `npm test` chạy test luật chơi.

## Đăng lên mạng miễn phí

Đẩy mã lên một repo công khai trên GitHub, vào Settings > Pages, chọn Source là GitHub Actions. Từ đó mỗi lần đẩy lên nhánh `main`, GitHub tự test, build và đăng (`.github/workflows/deploy.yml`).

## Đếm lượt chơi (tùy chọn)

Tạo tài khoản miễn phí ở [GoatCounter](https://www.goatcounter.com/), lấy phần tên trong địa chỉ `<tên>.goatcounter.com`, rồi vào Settings > Secrets and variables > Actions > Variables của repo, thêm biến `COUNTER` bằng tên đó và chạy lại workflow. Không có biến này thì game không gửi gì ra ngoài. Gửi những gì: `src/stats.ts`.

## Chơi khi mất mạng

Ai đã mở game một lần thì lần sau mở được cả khi không có mạng. `npm run build` ghi ra `dist/sw.js` từ `offline/sw.js`, kèm danh sách file của bản đó. Có mạng thì trang luôn được hỏi mới trước, nên người chơi vẫn nhận bản mới ngay. Khi `npm run dev` thì không có phần này; muốn thử thì build rồi mở `dist/` qua một server tĩnh.

Muốn bỏ hẳn: xóa dòng `register('./sw.js')` trong `src/main.ts`, và để `offline/sw.js` chỉ còn hai việc là xóa các kho `loan-xa-*` rồi gọi `self.registration.unregister()`. Đừng chỉ xóa file, máy đã cài sẽ giữ bản cũ.

## Mã nguồn

| Chỗ | Việc |
| --- | --- |
| `src/game/chars/` | mỗi nhân vật một file: chỉ số và bộ chiêu; `moves.ts` giải thích từng mảnh ghép của một đòn |
| `src/game/data.ts` | đạn, vũ khí, món đồ, các con số chung |
| `src/game/maps.ts` | địa hình bảy sân |
| `src/game/yard.ts`, `src/yards.ts` | sân tự xây: giới hạn, nhịp của bẫy, mã trong link; kho sân trên máy |
| `src/game/sim.ts` | toàn bộ luật, mỗi lần `step` là 1/60 giây, không đụng tới màn hình |
| `src/game/bot.ts` | máy AI, chỉ bấm nút như người chơi |
| `src/render/` | vẽ nhân vật (`chars/`), sân 3D (`three/`, dùng Three.js, bốn sân địa hình và bục của sân tự xây trong `three/arenas/`), sân 2D dự phòng (`stage/`), đạn (`shots/`), món đồ, trạng thái, phụ kiện, hiệu ứng |
| `src/input.ts`, `src/touch.ts`, `src/fullscreen.ts` | bàn phím (một hoặc hai người), tay cầm, nút cảm ứng, toàn màn hình |
| `src/bench.ts`, `src/ui/workshop.ts`, `src/ui/yards.ts` | xưởng xây sân: kéo thả, khay đồ, kho sân |
| `src/ui/`, `src/style.css`, `src/art/` | menu, thẻ trong trận, tập luyện, tủ đồ, phòng chơi, kết quả; hình bánh kẹo |
| `src/stand.ts` | cái sân sau lưng menu, có hai máy đánh nhau nhè nhẹ ở chỗ trống |
| `src/audio.ts` | âm thanh và nhạc, tạo bằng code |
| `src/net/` | chơi online: chủ phòng (`host.ts`), khách (`guest.ts`, `prediction.ts`), kết nối (`trystero.ts`) |
| `src/online.ts`, `src/play.ts` | mở và vào phòng; ba kiểu trận: đấu máy, chủ phòng, khách |
| `src/tower.ts`, `src/replay.ts`, `src/progress.ts` | leo tháp, chiếu lại cú cuối, nhiệm vụ và phiếu bé ngoan |
| `src/daily.ts`, `src/ui/daily.ts` | đề hôm nay: ra đề theo ngày, ba viên xí ngầu, bảng cắm cờ, link thách |
| `src/coach.ts`, `src/ui/coach.ts` | sáu bài học của trận đầu |
| `src/stats.ts` | đếm lượt chơi và lỗi |
| `src/view.ts` | camera, thứ tự vẽ, tự giảm chất lượng trên máy yếu, tự dựng lại sân khi điện thoại lấy mất bộ nhớ đồ họa |
| `src/render/three/world.ts`, `src/render/three/slices.ts` | sân 3D được dựng từng lát vài mili giây mỗi khung hình; chưa xong thì đứng tạm trên khối trơn |
| `index.html`, `offline/sw.js` | màn chờ có logo; giữ game trên máy để mở khi mất mạng |
| `src/main.ts` | ghép các phần |
| `dev/` | trang vẽ ảnh bìa (`cover.html`) và xem thử từng phần khi đang `npm run dev`; `clip.html` chiếu một chiêu thành dải phim |

`step` chỉ phụ thuộc trạng thái và nút bấm, nên cùng thao tác luôn cho cùng kết quả. Chế độ online dựa vào điều đó: giữ nguyên tính chất này khi sửa luật.

## Thứ lấy từ ngoài

| Tên | Dùng để | Giấy phép |
| --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) | dựng map 3D | MIT |
| [Trystero](https://github.com/dmotz/trystero) | ghép phòng online không cần server | MIT |
| [Cherry Bomb One](https://fontsource.org/fonts/cherry-bomb-one), [Baloo 2](https://fontsource.org/fonts/baloo-2), [Coiny](https://fontsource.org/fonts/coiny) | chữ | OFL 1.1 |
| [Vite](https://github.com/vitejs/vite), [TypeScript](https://github.com/microsoft/TypeScript) | công cụ dựng web | MIT, Apache 2.0 |

Bản Cherry Bomb One trên mạng vẽ thiếu nét ngang của chữ Đ, nên `src/fonts/cherry-bomb-dd.woff2` cắt riêng chữ Ð của chính phông đó để thay (OFL 1.1, giữ nguyên giấy phép).

Nhân vật, map, món đồ, hình bánh kẹo của giao diện (`src/art/`), hiệu ứng, âm thanh và nhạc đều tự làm bằng code.
