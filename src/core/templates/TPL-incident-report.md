# Incident Report — Báo cáo sự cố

| ID | Ngày | Mức độ | Trạng thái |
|----|------|--------|------------|
| INC-[NNN] | YYYY-MM-DD | SEV1 \| SEV2 \| SEV3 | open \| mitigated \| resolved |

## Tóm tắt
[1–2 câu: chuyện gì, ảnh hưởng ai.]

## Tác động
| Hạng mục | Chi tiết |
|----------|----------|
| Người dùng ảnh hưởng | |
| Dịch vụ / module | |
| Thời gian gián đoạn | từ … đến … (phút) |
| Dữ liệu | có mất/hỏng không |

## Dòng thời gian
| Thời điểm | Sự kiện |
|-----------|---------|
| HH:MM | phát hiện |
| HH:MM | giảm thiểu |
| HH:MM | khôi phục |

## Nguyên nhân trực tiếp
[Cái gì hỏng ngay lúc đó. Root cause đầy đủ → [postmortem](TPL-postmortem.md).]

## Xử lý & khôi phục
[Đã làm gì để dừng chảy máu.]

## Theo dõi
- [ ] [Hành động ngăn tái diễn · chủ · hạn]
- [ ] Sự cố nghiêm trọng/lặp lại → mở [postmortem](TPL-postmortem.md)
- [ ] Cần sửa tài liệu đã duyệt → sửa tại chỗ, tăng version; mở CR (DOC-18) khi người yêu cầu
