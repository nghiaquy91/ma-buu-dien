#!/usr/bin/env python3
"""Đóng gói bộ mã bưu điện chính thức của Bưu điện Nhật (utf_ken_all.csv)
thành du-lieu.json gọn nhẹ cho trang web.

Cách dùng:  python3 dong-goi.py <đường dẫn utf_ken_all.csv> <ngày dữ liệu yyyy-mm-dd>
"""
import csv, json, re, sys, unicodedata
from pathlib import Path

nguon = Path(sys.argv[1])
ngay = sys.argv[2]
dich = Path(__file__).parent / "du-lieu.json"

hang = []
with nguon.open(encoding="utf-8", newline="") as f:
    for r in csv.reader(f):
        hang.append((r[3], r[2].strip(), r[4], r[5], r[6], r[7], r[8]))

# 1) Ghép các dòng bị ngắt giữa dấu ngoặc (cùng một mã, tên khu kéo dài nhiều dòng)
ghep = []
i = 0
while i < len(hang):
    ma_tinh, ma, kana_tp, kana_khu, tinh, tp, khu = hang[i]
    if "（" in khu and "）" not in khu:
        j = i + 1
        while j < len(hang) and hang[j][1] == ma:
            khu += hang[j][6]
            if hang[j][3] != kana_khu and "）" not in kana_khu:
                kana_khu += hang[j][3]
            j += 1
            if "）" in khu:
                break
        i = j
    else:
        i += 1
    ghep.append((ma_tinh, ma, kana_tp, kana_khu, tinh, tp, khu))


def ban_rong(s):
    return unicodedata.normalize("NFKC", s)


def don_khu(khu, kana):
    """Trả (tên khu, kana, ghi chú phạm vi)."""
    if khu == "以下に掲載がない場合" or khu.endswith("の次に番地がくる場合"):
        return "", "", ""
    if khu.endswith("一円") and khu != "一円":
        return "", "", ""
    ghi_chu = ""
    m = re.match(r"^(.*?)（(.*)）$", khu)
    if m:
        goc, trong = m.group(1), m.group(2)
        kana_goc = re.sub(r"[（(].*$", "", kana)
        if re.fullmatch(r"[０-９]+階", trong):
            so = ban_rong(trong[:-1])
            return goc + so + "階", kana_goc + so + "カイ", ""
        if trong in ("地階・階層不明", "次のビルを除く"):
            return goc, kana_goc, ""
        return goc, kana_goc, ban_rong(trong)
    return khu, re.sub(r"[（(].*$", "", kana), ghi_chu


tinh_ds, tinh_so = [], {}
tp_ds, tp_so = [], {}
dong, da_co = [], set()
for ma_tinh, ma, kana_tp, kana_khu, tinh, tp, khu in ghep:
    if tinh not in tinh_so:
        tinh_so[tinh] = len(tinh_ds)
        tinh_ds.append([tinh, ma_tinh])
    khoa_tp = (tinh, tp)
    if khoa_tp not in tp_so:
        tp_so[khoa_tp] = len(tp_ds)
        tp_ds.append([tinh_so[tinh], tp, kana_tp])
    ten, kana, ghi_chu = don_khu(khu, kana_khu)
    khoa = (ma, tp_so[khoa_tp], ten, ghi_chu)
    if khoa in da_co:
        continue
    da_co.add(khoa)
    for x in (ten, kana, ghi_chu):
        assert "\t" not in x and "\n" not in x
    dong.append((ma, tp_so[khoa_tp], ten, kana, ghi_chu))

dong.sort(key=lambda d: d[0])
assert len(tinh_ds) == 47, len(tinh_ds)
van_ban = "\n".join(f"{m}\t{t}\t{k}\t{ka}\t{g}" for m, t, k, ka, g in dong)
dich.write_text(
    json.dumps({"ngay": ngay, "tinh": tinh_ds, "tp": tp_ds, "khu": van_ban},
               ensure_ascii=False, separators=(",", ":")),
    encoding="utf-8",
)
print(f"{len(hang)} dòng gốc → {len(dong)} dòng, {len(tp_ds)} thành phố/quận, "
      f"{len({d[0] for d in dong})} mã, {dich.stat().st_size/1e6:.2f} MB")
