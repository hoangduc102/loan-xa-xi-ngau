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

## Mã nguồn

| Chỗ | Việc |
| --- | --- |
| `src/game/data.ts` | số liệu nhân vật, đòn, sàn đấu, món đồ: chỉnh cân bằng ở đây |
| `src/game/sim.ts` | toàn bộ luật, mỗi lần `step` là 1/60 giây, không đụng tới màn hình |
| `src/game/bot.ts` | máy AI, chỉ bấm nút như người chơi |
| `src/render/` | vẽ nhân vật (`chars/`), map 3D (`three/`, dùng Three.js), map 2D dự phòng (`stage/`), món đồ, chiêu, hiệu ứng |
| `src/input.ts`, `src/touch.ts` | bàn phím và nút cảm ứng |
| `src/ui/` | menu, thanh thông tin, kết quả |
| `src/audio.ts` | âm thanh và nhạc, tạo bằng code |
| `src/net/` | chơi online: chủ phòng (`host.ts`), khách (`guest.ts`, `prediction.ts`), kết nối (`trystero.ts`) |
| `src/online.ts`, `src/play.ts` | mở và vào phòng; ba kiểu trận: đấu máy, chủ phòng, khách |
| `src/view.ts` | camera, thứ tự vẽ, tự giảm chất lượng trên máy yếu |
| `src/main.ts` | ghép các phần |
| `dev/` | trang vẽ ảnh bìa (`cover.html`) và xem thử từng phần khi đang `npm run dev` |

`step` chỉ phụ thuộc trạng thái và nút bấm, nên cùng thao tác luôn cho cùng kết quả. Chế độ online sau này dựa vào điều đó: giữ nguyên tính chất này khi sửa luật.

## Thứ lấy từ ngoài

| Tên | Dùng để | Giấy phép |
| --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) | dựng map 3D | MIT |
| [Trystero](https://github.com/dmotz/trystero) | ghép phòng online không cần server | MIT |
| [Coiny](https://fontsource.org/fonts/coiny), [Mali](https://fontsource.org/fonts/mali) | chữ | OFL 1.1 |
| [Vite](https://github.com/vitejs/vite), [TypeScript](https://github.com/microsoft/TypeScript) | công cụ dựng web | MIT, Apache 2.0 |

Nhân vật, map, món đồ, hiệu ứng, âm thanh và nhạc đều tự làm bằng code.
