// The places every letter set can stand in: drawn by kit/scenery (not by the set), each by day, at sunset and at night.
// Plain data (no React, no imports): read by the video, the command line and the app's page through the song's options.
// The ids differ from the Zoomies' own places (park, jungle, road, stars, party), which that set still draws itself.
const ALL_PLACES = [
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
  { id: "island", label: "Đảo nhỏ", hint: "Hòn đảo nhỏ giữa biển, cây dừa, thuyền buồm xa xa." },
  { id: "arctic", label: "Bắc cực", hint: "Băng trôi, lều tuyết tròn, cực quang lúc đêm." },
  { id: "volcano", label: "Núi lửa", hint: "Ngọn núi lửa nhả khói nhẹ, đá và dương xỉ." },
  { id: "cave", label: "Hang pha lê", hint: "Hang đá với những khối pha lê lấp lánh." },
  { id: "waterfall", label: "Thác nước", hint: "Thác nước đổ xuống hồ, vách đá và cầu vồng nhỏ." },
  { id: "flowerField", label: "Đồng hoa", hint: "Cánh đồng hoa nhiều màu, bướm bay." },
  { id: "riceField", label: "Đồng lúa", hint: "Ruộng lúa xanh, bờ ruộng, cò trắng và núi xa." },
  { id: "orchard", label: "Vườn quả", hint: "Hàng cây trĩu quả đỏ, giỏ quả và thang gỗ." },
  { id: "pond", label: "Ao vịt", hint: "Ao nhỏ có vịt bơi, lau sậy và cầu gỗ." },
  { id: "autumn", label: "Rừng mùa thu", hint: "Cây lá vàng lá đỏ, lá rơi chầm chậm." },
  { id: "bamboo", label: "Rừng tre", hint: "Những thân tre cao đung đưa, lá tre rơi." },
  { id: "savanna", label: "Thảo nguyên", hint: "Cỏ vàng, cây tán dẹt, hươu cao cổ xa xa." },
  { id: "dino", label: "Xứ khủng long", hint: "Dương xỉ to, núi lửa xa, khủng long cổ dài hiền lành." },
  { id: "moon", label: "Mặt trăng", hint: "Mặt đất xám có hố, Trái Đất trên trời, lá cờ nhỏ." },
  { id: "zoo", label: "Sở thú", hint: "Cổng sở thú, hàng rào, hươu cao cổ và voi ló ra." },
  { id: "stadium", label: "Sân vận động", hint: "Sân cỏ, khán đài nhiều màu, khung thành và cờ." },
  { id: "station", label: "Ga tàu", hint: "Sân ga có mái che, đồng hồ, đường ray và tàu đỗ." },
  { id: "airport", label: "Sân bay", hint: "Đài kiểm soát, đường băng, máy bay bay ngang trời." },
  { id: "harbor", label: "Bến cảng", hint: "Cầu tàu, thuyền neo, cần cẩu và hải âu." },
  { id: "construction", label: "Công trường", hint: "Cần cẩu, xe xúc, cọc tiêu và nhà đang xây." },
  { id: "market", label: "Chợ", hint: "Các sạp hàng có mái bạt sọc, trái cây và dây cờ." },
  { id: "raceTrack", label: "Đường đua", hint: "Đường đua, vạch kẻ ca rô, khán đài và cờ." },
  { id: "village", label: "Làng quê", hint: "Nhà mái đỏ, ống khói, hàng rào và con đường nhỏ." },
  { id: "lighthouse", label: "Ngọn hải đăng", hint: "Ngọn hải đăng sọc đỏ trắng trên mỏm đá, sóng biển." },
  { id: "camp", label: "Khu cắm trại", hint: "Lều vải, đống lửa trại, rừng thông và trời sao lúc đêm." },
  { id: "pirate", label: "Tàu cướp biển", hint: "Con tàu buồm to ngoài khơi, đảo nhỏ và rương kho báu." },
  { id: "classroom", label: "Lớp học", hint: "Bảng đen, kệ sách, cửa sổ và dây chữ cái treo tường." },
  { id: "bedroom", label: "Phòng ngủ", hint: "Giường, cửa sổ thấy trời, kệ đồ chơi và đèn ngủ." },
  { id: "kitchen", label: "Nhà bếp", hint: "Tủ bếp, nồi hơi bốc nhẹ, cửa sổ và giỏ trái cây." },
  { id: "bakery", label: "Tiệm bánh", hint: "Quầy bánh, kệ bánh mì và bánh kem, mái hiên sọc." },
  { id: "toyRoom", label: "Phòng đồ chơi", hint: "Kệ đồ chơi, gấu bông, khối gỗ và ngựa gỗ bập bênh." },
  { id: "library", label: "Thư viện", hint: "Những kệ sách cao nhiều màu, thang gỗ và đèn bàn." },
  { id: "rainy", label: "Ngày mưa", hint: "Mây xám nhạt, mưa rơi nhẹ, vũng nước và cây dù." },
  { id: "lanternFest", label: "Hội đèn lồng", hint: "Dây đèn lồng nhiều màu, cờ và nhà nhỏ, đèn sáng lúc đêm." },
] as const;

export type SharedPlace = (typeof ALL_PLACES)[number]["id"];
/** places listed above whose drawing is not finished or not looked over yet: they can be drawn by name, but are not offered */
const NOT_READY: readonly string[] = [
  "island", "arctic", "volcano", "cave", "waterfall", "flowerField", "riceField",
  "orchard", "pond", "autumn", "bamboo", "savanna", "dino", "moon",
  "zoo", "stadium", "station", "airport", "harbor", "construction",
  "market", "raceTrack", "village", "lighthouse", "camp", "pirate",
  "classroom", "bedroom", "kitchen", "bakery", "toyRoom", "library", "rainy", "lanternFest",
];
/** the places a video can be given */
export const SHARED_PLACES = ALL_PLACES.filter((place) => !NOT_READY.includes(place.id));
export const isSharedPlace = (s: string | undefined): s is SharedPlace => ALL_PLACES.some((p) => p.id === s);
