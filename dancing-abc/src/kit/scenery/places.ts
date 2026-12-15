// The places every letter set can stand in: drawn by kit/scenery (not by the set), each by day, at sunset and at night.
// Plain data (no React, no imports): read by the video, the command line and the app's page through the song's options.
// The ids differ from the Zoomies' own places (park, jungle, road, stars, party), which that set still draws itself.
export const SHARED_PLACES = [
  { id: "garden", label: "Công viên", hint: "Đồi cỏ, cây tròn, hoa đung đưa, mây trôi." },
  { id: "beach", label: "Bãi biển", hint: "Cát vàng, sóng biển gợn, hai cây dừa đung đưa." },
  { id: "forest", label: "Rừng cây", hint: "Rặng thông xanh, nấm nhỏ, lá rơi chầm chậm." },
  { id: "snow", label: "Tuyết", hint: "Đồi tuyết trắng, cây thông phủ tuyết, người tuyết, tuyết rơi." },
  { id: "space", label: "Vũ trụ", hint: "Sao lấp lánh, hành tinh có vành, mặt trăng có hố." },
  { id: "city", label: "Thành phố", hint: "Nhà cao tầng có cửa sổ, đèn đường, mây trôi." },
  { id: "farm", label: "Nông trại", hint: "Chuồng đỏ, cối xay gió quay chậm, ruộng và hàng rào." },
  { id: "undersea", label: "Dưới biển", hint: "Nước xanh, tia nắng, bong bóng nổi, cá bơi, rong biển." },
  { id: "desert", label: "Sa mạc", hint: "Đồi cát vàng và xương rồng." },
  { id: "mountain", label: "Núi", hint: "Những đỉnh núi phủ tuyết, hồ nước xanh và cây thông." },
  { id: "candy", label: "Xứ kẹo", hint: "Kẹo mút to, đồi kẹo hồng và kẹo rắc rơi nhẹ." },
  { id: "castle", label: "Lâu đài", hint: "Lâu đài trên đồi với những lá cờ bay." },
  { id: "playground", label: "Sân chơi", hint: "Xích đu đung đưa, cầu trượt và quả bóng nảy." },
  { id: "rainbowSky", label: "Trên mây", hint: "Cầu vồng, mây trôi và khinh khí cầu." },
  { id: "jungleRiver", label: "Bờ sông", hint: "Dòng sông, lau sậy và lá sen nổi." },
  { id: "circus", label: "Rạp xiếc", hint: "Lều xiếc sọc màu, cờ đuôi nheo và bóng bay." },
] as const;

export type SharedPlace = (typeof SHARED_PLACES)[number]["id"];
export const isSharedPlace = (s: string | undefined): s is SharedPlace => SHARED_PLACES.some((p) => p.id === s);
