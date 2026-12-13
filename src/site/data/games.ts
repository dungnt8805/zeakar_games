import type { Locale } from '../i18n/ui';
import GAME_MEDIA from './game-media.json';
import GAME_TEXT from '../i18n/game-texts.json';
import { UI_TRANSLATIONS } from '../i18n/ui';
import PRIVACY from './privacy-translations.json';

export interface Game {
	id: string;
	title: string;
	tagline: string;
	description: string;
	longDescription: string;
	category: 'Arcade' | 'Puzzle' | 'Brain' | 'Casual' | 'Shooter';
	categoryLabel: string;
	/** null until the store listing has enough ratings to show one. */
	rating: number | null;
	reviewsCount: string;
	downloads: string;
	ageRating: string;
	featured: boolean;
	badge?: string;
	icon: string;
	banner: string;
	screenshots: string[];
	features: string[];
	privacyUrl: string;
	/** Whether the privacy policy has translated pages under /policies/<id>/; newer games only link to the original. */
	policyPage: boolean;
	googlePlayUrl: string;
	appStoreUrl: string;
	releaseDate: string;
	size: string | null;
}

interface RawGame {
	id: keyof typeof GAME_MEDIA;
	category: 'Arcade' | 'Puzzle' | 'Brain' | 'Casual' | 'Shooter';
	rating: number | null;
	downloads: string;
	ageRating: string;
	featured: boolean;
	privacyUrl: string;
	googlePlayUrl: string;
	appStoreUrl: string;
	releaseDate: string;
	size: string | null;
	vi: {
		title: string;
		tagline: string;
		description: string;
		longDescription: string;
		categoryLabel: string;
		reviewsCount: string;
		badge?: string;
		features: string[];
	};
	en: {
		title: string;
		tagline: string;
		description: string;
		longDescription: string;
		categoryLabel: string;
		reviewsCount: string;
		badge?: string;
		features: string[];
	};
}

const RAW_GAMES: RawGame[] = [
	{
		id: 'aster-strike',
		privacyUrl: 'https://game.lamian.dev/aster-privacy-policy.html',
		category: 'Shooter',
		rating: 4.8,
		downloads: '10K+',
		ageRating: '3+',
		featured: true,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.asterstrike',
		appStoreUrl: 'https://apps.apple.com/us/app/aster-strike-galaxy-shooter/id6844327600',
		releaseDate: '2024',
		size: '65 MB',
		vi: {
			title: 'Aster Strike: Galaxy Shooter',
			tagline: 'Game bắn phi thuyền không gian cổ điển với chiến dịch 30 màn kịch tính',
			description:
				'Lái phi thuyền, né mưa đạn và phản công trong Aster Strike. Game bắn máy bay, bắn phi thuyền offline với chiến dịch 30 màn. Phá đội hình địch, nâng cấp trang bị và chiến đấu để giành lại Aster-01 từ SENTINEL.',
			longDescription:
				'Aster Strike mang lại cảm giác hoài niệm của những tựa game bắn ruồi không gian cổ điển kết hợp đồ họa hiện đại.\n\n• Kéo để lái, tự động khai hỏa: Luồn qua khe đạn, đối phó tên lửa tự dẫn và tiêu diệt kẻ địch trên không lẫn mặt đất.\n• Chiến dịch 30 màn: Vượt qua các khu vực không gian hiểm trở, đối đầu với trùm cơ khí SENTINEL hùng mạnh.\n• Hệ thống nâng cấp phi thuyền: Tăng cường hỏa lực, lá chắn năng lượng Mega Shield và vũ khí hủy diệt.\n• Chơi offline hoàn toàn mọi lúc mọi nơi.',
			categoryLabel: 'Bắn phi thuyền',
			reviewsCount: 'Đánh giá tích cực',
			badge: '🔥 Game Mới Đỉnh Cao',
			features: [
				'Kéo để di chuyển mượt mà, khai hỏa tự động liên thanh',
				'Chiến dịch 30 màn thử thách với boss SENTINEL hoành tráng',
				'Nâng cấp Laser, Mega Shield, Tên lửa tầm nhiệt',
				'Chơi Offline 100% không cần kết nối mạng'
			]
		},
		en: {
			title: 'Aster Strike: Galaxy Shooter',
			tagline: 'Classic arcade space shooter with an intense 30-stage campaign',
			description:
				'Pilot your starship, dodge bullet hell, and counterattack in Aster Strike. Blast through enemy formations, upgrade weapons, and reclaim Aster-01 from SENTINEL.',
			longDescription:
				'Aster Strike captures the golden age of vertical scrolling arcade shooters infused with fluid modern effects.\n\n• Drag to Steer, Auto-Fire: Dodge dense bullet patterns, navigate around homing missiles, and eliminate air & ground hostiles.\n• 30-Mission Campaign: Travel across treacherous orbital sectors and confront the colossal robotic SENTINEL fleet.\n• Deep Starship Upgrades: Enhance lasers, unleash energy Mega Shields, and fire devastating thermal rockets.\n• 100% Offline Play: Enjoy seamless arcade action without an internet connection.',
			categoryLabel: 'Galaxy Shooter',
			reviewsCount: 'Positive Reviews',
			badge: '🔥 Hot New Release',
			features: [
				'Fluid drag-to-steer controls with auto-firing laser cannons',
				'30-mission campaign with epic SENTINEL boss battles',
				'Upgrade Lasers, Mega Shields, and Heat-seeking Missiles',
				'Play 100% Offline with zero internet required'
			]
		}
	},
	{
		id: 'blokito-puzzle',
		privacyUrl: 'https://game.lamian.dev/blokito-puzzle-privacy.html',
		category: 'Puzzle',
		rating: 4.8,
		downloads: '50K+',
		ageRating: '3+',
		featured: true,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.blockblast',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2024',
		size: '48 MB',
		vi: {
			title: 'Blokito Puzzle: Block Blast',
			tagline: 'Game xếp khối đầy màu sắc thư giãn và thử thách săn điểm kỷ lục',
			description:
				'Kéo khối vào bàn cờ 8x8, lấp đầy hàng hoặc cột để xóa ô. Chọn chế độ Classic để lập kỷ lục hoặc khám phá hơn 300 màn Adventure hấp dẫn.',
			longDescription:
				'Blokito Puzzle là tựa game xếp hình khối mang phong cách hiện đại, giúp bạn thư giãn sau những giờ làm việc căng thẳng:\n\n• Dễ làm quen, thú vị khi tính toán: Đặt các khối vào ô trống để xóa hàng hoặc cột.\n• Chế độ Classic: Nối các chuỗi combo liên tiếp để đạt điểm số cao nhất.\n• Chế độ Adventure: Vượt qua hơn 300 màn chơi độc đáo với chướng ngại vật sáng tạo.\n• Hiệu ứng nổ khối mãn nhãn, âm thanh sống động kích thích não bộ.',
			categoryLabel: 'Giải đố (Puzzle)',
			reviewsCount: 'Yêu thích hàng đầu',
			badge: '⭐ Top Puzzle Game',
			features: [
				'Bàn cờ 8x8 với cơ chế xếp khối trực quan',
				'Hơn 300 màn Adventure đa dạng thử thách',
				'Hệ thống Combo điểm nhân bội số cực kỳ kích thích',
				'Không giới hạn thời gian, chơi thư thái'
			]
		},
		en: {
			title: 'Blokito Puzzle: Block Blast',
			tagline: 'Relaxing colorful block puzzle & high-score combo challenge',
			description:
				'Drag blocks onto an 8x8 grid, fill rows or columns to clear lines, and play classic mode or journey through 300+ adventure levels.',
			longDescription:
				'Blokito Puzzle combines intuitive block-fitting with satisfying board clears to keep your brain sharp:\n\n• Easy to Learn, Fun to Master: Place pieces into empty spaces. When a row or column fills up, it blasts away.\n• Classic Mode: Keep clearing lines and chaining streaks to achieve record-shattering high scores.\n• Adventure Mode: Progress through 300+ distinct handcrafted levels with exciting layout twists.\n• Beautiful Block Visuals: Crisp haptic audio and vibrant explosions for true relaxation.',
			categoryLabel: 'Block Puzzle',
			reviewsCount: 'Top Player Favorite',
			badge: '⭐ Top Puzzle Game',
			features: [
				'Classic 8x8 grid with intuitive drag-and-drop gameplay',
				'Over 300 handcrafted adventure challenges',
				'Exciting streak & multiplier combo scoring system',
				'No pressure or time limits, pure puzzle fun'
			]
		}
	},
	{
		id: 'grill-pop',
		privacyUrl: 'https://game.lamian.dev/grillpop-privacy.html',
		category: 'Casual',
		rating: 4.8,
		downloads: '20K+',
		ageRating: '3+',
		featured: true,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.grillpop',
		appStoreUrl: 'https://apps.apple.com/us/app/foodie-grill-pop/id6844409334',
		releaseDate: '2024',
		size: '72 MB',
		vi: {
			title: 'Foodie: Grill Pop - 3D Match',
			tagline: 'Game giải đố xếp xiên đồ ăn 3D độc đáo và ngon mắt',
			description:
				'Gom những xiên đồ ăn giống nhau và tạo chỗ cho mẻ tiếp theo! Di chuyển xiên nướng giữa các bếp để ghép bộ ba và phục vụ khách hàng.',
			longDescription:
				'Grill Pop là tựa game giải đố sắp xếp ẩm thực 3D sáng tạo:\n\n• Xếp xiên, ghép ba, phục vụ: Di chuyển các que xiên nướng thịt, rau củ qua lại giữa các bếp nướng có vị trí giới hạn.\n• Khay nhiều lớp & băng chuyền: Càng lên màn cao, các món ăn nhiều tầng và cơ chế băng chuyền đòi hỏi tính toán nước đi khéo léo.\n• Đồ họa 3D bắt mắt: Những món nướng thơm lừng, đồ họa sống động tạo cảm giác thư giãn tuyệt đối.',
			categoryLabel: 'Xếp hình 3D',
			reviewsCount: 'Rất được yêu thích',
			badge: '🍢 Cực Kỳ Cuốn Hút',
			features: [
				'Mô hình ẩm thực 3D ngon miệng, sắc nét',
				'Cơ chế giải đố Match 3 kết hợp quản lý chỗ trống thông minh',
				'Hàng trăm cấp độ từ đơn giản đến phức tạp',
				'Âm thanh xèo xèo nướng đồ ăn chân thực vui nhộn'
			]
		},
		en: {
			title: 'Foodie: Grill Pop - 3D Match',
			tagline: 'Unique & appetizing 3D BBQ food matching puzzle',
			description:
				'Group matching food skewers to make room for the next batch! Move skewers between grills to match triplets and serve happy customers.',
			longDescription:
				'Grill Pop is a fresh 3D culinary sorting puzzle that satisfies both the eyes and the mind:\n\n• Sort, Match 3, Serve: Move skewers between limited grill slots. Match three of the same type on one grill to serve them.\n• Layered Grills & Conveyors: Manage multi-tier racks and shifting trays that require smart, forward-thinking moves.\n• Scrumptious 3D Art: Sizzling grilled meats, skewers, and veggies brought to life with mouthwatering visual detail.',
			categoryLabel: '3D Casual Match',
			reviewsCount: 'Fan Favorite',
			badge: '🍢 Sizzling Fun',
			features: [
				'Crisp, mouthwatering 3D food models and textures',
				'Clever Match-3 mechanics blended with spatial sorting',
				'Hundreds of levels from casual warmth to brain-stretching',
				'Realistic BBQ sizzle sound effects for deep immersion'
			]
		}
	},
	{
		id: 'mochi-tiles',
		privacyUrl: 'https://game.lamian.dev/mochi-tiles-policy.html',
		category: 'Puzzle',
		rating: 4.8,
		downloads: '15K+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.tilematchpuzzle',
		appStoreUrl: 'https://apps.apple.com/us/app/mochi-tiles-triple-match/id6844567183',
		releaseDate: '2024',
		size: '56 MB',
		vi: {
			title: 'Mochi Tiles: Triple Match',
			tagline: 'Ghép ba ô thư giãn lấy cảm hứng từ khu vườn Á Đông thanh tịnh',
			description:
				'Dành khoảng nghỉ nhẹ nhàng với Mochi Tiles. Ghép 3 ô giống nhau, dọn sạch bàn chơi và cùng Mochi khám phá phong cảnh thơ mộng.',
			longDescription:
				'Mochi Tiles đưa bạn vào một chuyến dạo chơi thư thái qua những khu vườn thiền định và sông nước êm đềm:\n\n• Chạm để xếp ô vào khay 7 vị trí: Ghép 3 ô hoa văn giống nhau để làm biến mất.\n• Tính toán lớp ô xếp chồng: Cân nhắc thứ tự lấy ô để không làm đầy khay chứa.\n• Nhạc nền thiền định êm ái, xóa tan mọi căng thẳng mệt mỏi.',
			categoryLabel: 'Giải đố (Puzzle)',
			reviewsCount: 'Đánh giá cao',
			badge: '🌸 Thư Giãn Thiền Định',
			features: [
				'Nghệ thuật hoa văn truyền thống tinh tế',
				'Hệ thống gợi ý & xáo bài hỗ trợ khi gặp thế bí',
				'Âm nhạc du dương mộc mạc',
				'Chơi ngoại tuyến tiện lợi'
			]
		},
		en: {
			title: 'Mochi Tiles: Triple Match',
			tagline: 'Relaxing Zen garden-inspired triple tile matching journey',
			description:
				'Take a calm break with Mochi Tiles. Match 3 identical tiles, clear the board, and explore serene landscapes.',
			longDescription:
				'Mochi Tiles invites you on a mindful, peaceful journey through Asian-inspired botanical gardens:\n\n• Tap to Move Tiles: Collect three identical tiles to clear them from your 7-slot bar.\n• Navigate Multi-Tier Layers: Strategize your picks so your tray never overflows.\n• Calming Zen Soundtracks: Soft acoustic melodies designed to melt everyday stress away.',
			categoryLabel: 'Triple Tile Match',
			reviewsCount: 'Highly Rated',
			badge: '🌸 Zen Relaxation',
			features: [
				'Delicate traditional garden patterns and visual aesthetics',
				'Helpful Hint & Shuffle boosters for tricky stacked boards',
				'Gentle, melodic acoustic Zen background music',
				'Convenient offline play anytime'
			]
		}
	},
	{
		id: 'memory-pairs',
		privacyUrl: 'https://game.lamian.dev/privacy',
		category: 'Brain',
		rating: 4.8,
		downloads: '10K+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.zeakar.games.matchingcard',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2023',
		size: '28 MB',
		vi: {
			title: 'Memory Pairs: Card Match',
			tagline: 'Ghép thẻ hình và rèn luyện trí nhớ não bộ mỗi ngày',
			description:
				'Trò chơi ghép cặp hình ảnh tuyệt vời để rèn luyện trí nhớ, khả năng tập trung, độ chính xác và phản xạ nhanh của mắt với 7 chế độ chơi.',
			longDescription:
				'Memory Pairs là bài tập thể dục não bộ thú vị và hiệu quả dành cho mọi lứa tuổi:\n\n• 7 chế độ chơi đa dạng: Cổ điển, Phiêu lưu, Nhớ tất cả, Giới hạn nước đi, v.v.\n• Rèn luyện sự tập trung: Giữ cho trí óc luôn minh mẫn, tăng cường phản xạ thị giác.\n• Hàng trăm gói thẻ chủ đề rực rỡ sắc màu.',
			categoryLabel: 'Luyện trí não',
			reviewsCount: 'Yêu thích',
			badge: '🧠 Rèn Luyện Trí Não',
			features: [
				'7 chế độ rèn luyện trí nhớ khoa học',
				'Giao diện trực quan, dễ thao tác',
				'Theo dõi tiến bộ ghi nhớ mỗi ngày',
				'Phù hợp cho cả trẻ nhỏ và người lớn'
			]
		},
		en: {
			title: 'Memory Pairs: Card Match',
			tagline: 'Match card pairs and train your brain memory daily',
			description:
				'Brain training picture matching game to improve focus, accuracy, visual reaction speed with 7 diverse game modes.',
			longDescription:
				'Memory Pairs is a workout for your brain that fits right into your pocket:\n\n• 7 Rich Modes: Classic Memory, Adventure, Remember All, Move Limit, and more.\n• Sharpen Attention: Boost visual cognitive speed, focus, and short-term memory recall.\n• Colorful Themes: Beautiful card packs ranging from playful icons to intricate symbols.',
			categoryLabel: 'Brain Trainer',
			reviewsCount: 'Top Rated',
			badge: '🧠 Brain Fitness',
			features: [
				'7 scientifically crafted memory workout modes',
				'Clean, responsive and distraction-free interface',
				'Daily memory progress and score tracker',
				'Fun and beneficial for both children and adults'
			]
		}
	},
	{
		id: 'math-challenge',
		privacyUrl: 'https://game.lamian.dev/math_privacy',
		category: 'Brain',
		rating: 4.5,
		downloads: '10K+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.zeakar.games.mathgame',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2023',
		size: '22 MB',
		vi: {
			title: 'Math Challenge: Brain Game',
			tagline: 'Cải thiện kỹ năng toán học và tư duy logic phản xạ',
			description:
				'Trò chơi giáo dục hiệu quả kết hợp giải toán cộng, trừ, nhân, chia, căn bậc hai và thách thức bảng xếp hạng toàn cầu.',
			longDescription:
				'Math Challenge mang đến cách tiếp cận toán học sinh động, biến những phép tính khô khan thành các thử thách tốc độ nghẹt thở:\n\n• Đầy đủ các phép tính: Cộng, trừ, nhân, chia, lũy thừa, căn bậc hai.\n• Thi đấu điểm số: Thách thức tốc độ tính nhẩm của bạn với bạn bè và người chơi quốc tế.\n• Thói quen tích cực: Chỉ 5-10 phút mỗi ngày để tăng vọt khả năng nhẩm nhanh.',
			categoryLabel: 'Luyện trí não',
			reviewsCount: 'Giáo dục xuất sắc',
			badge: '📐 Toán Học Vui',
			features: [
				'Nhiều cấp độ từ tính nhẩm cơ bản đến phức tạp',
				'Chế độ tính giờ tăng tính kịch tính',
				'Giao diện trực quan rõ ràng',
				'Giúp cải thiện kết quả học tập và tư duy số học'
			]
		},
		en: {
			title: 'Math Challenge: Brain Game',
			tagline: 'Sharpen your math arithmetic skills and logical reflexes',
			description:
				'Effective educational math puzzle game covering addition, subtraction, multiplication, division, and global leaderboards.',
			longDescription:
				'Math Challenge turns rapid arithmetic into an exhilarating reflex game:\n\n• Comprehensive Operations: Addition, subtraction, multiplication, division, powers, and square roots.\n• Time Trials: Race against the ticking clock and climb global leaderboards.\n• Daily Brain Habit: Just 5-10 minutes each morning accelerates mental math speed dramatically.',
			categoryLabel: 'Math & Logic',
			reviewsCount: 'Great Educational',
			badge: '📐 Fun Math',
			features: [
				'Progressive difficulty from elementary drill to math wizardry',
				'Timed sprint challenges to test mental calculation speed',
				'Distraction-free, high-legibility interface',
				'Clinically proven to improve mental agility and focus'
			]
		}
	},
	{
		id: 'sudoku-challenge',
		privacyUrl: 'https://game.lamian.dev/sudoku_policy',
		category: 'Puzzle',
		rating: 4.6,
		downloads: '10K+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.zeakar.games.sudoku',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2023',
		size: '25 MB',
		vi: {
			title: 'Sudoku Challenge: Classic Logic',
			tagline: 'Chơi Sudoku logic kinh điển từ cấp độ Dễ đến Chuyên gia',
			description:
				'Hàng ngàn câu đố Sudoku kinh điển. Rèn luyện trí não, tư duy logic và thư giãn giải đố mọi lúc mọi nơi hoàn toàn offline.',
			longDescription:
				'Tựa game Sudoku chuẩn xác và hoàn thiện nhất dành cho người yêu thích các con số logic:\n\n• Cấp độ phong phú: Dễ, Trung bình, Khó và Chuyên gia (Expert).\n• Tính năng thông minh: Ghi chú nháp (Pencil notes), kiểm tra lỗi trùng lặp tự động, gợi ý khi gặp câu đố khó.\n• Giao diện tối giản sang trọng, bảo vệ mắt khi chơi vào ban đêm.',
			categoryLabel: 'Giải đố (Puzzle)',
			reviewsCount: 'Yêu thích cổ điển',
			badge: '🔢 Logic Kinh Điển',
			features: [
				'Hàng ngàn bảng số Sudoku logic độc nhất',
				'4 cấp độ cân não: Easy, Medium, Hard, Expert',
				'Hệ thống ghi chú (Note) và tự động tô sáng số trùng',
				'Hỗ trợ chế độ nền tối (Dark mode) dịu mắt'
			]
		},
		en: {
			title: 'Sudoku Challenge: Classic Logic',
			tagline: 'Classic number logic puzzles from Easy to Expert',
			description:
				'Thousands of classic logic number grids. Train your brain, boost logical reasoning, and unwind with offline Sudoku.',
			longDescription:
				'The definitive Sudoku experience tailored for purity and deep focus:\n\n• 4 Balanced Difficulties: Easy, Medium, Hard, and Expert.\n• Smart Assisting Tools: Pencil mark draft mode, duplicate highlight warnings, and intelligent hints.\n• Clean Dark Aesthetics: Sleek, high-contrast dark board design to prevent eye strain during night play.',
			categoryLabel: 'Classic Sudoku',
			reviewsCount: 'Timeless Classic',
			badge: '🔢 Number Logic',
			features: [
				'Thousands of unique, verifiable single-solution puzzles',
				'4 balanced skill levels: Easy, Medium, Hard, Expert',
				'Smart Pencil Notes & auto-highlight duplicate digits',
				'Eye-friendly Dark Mode built for hours of relaxing focus'
			]
		}
	},
	{
		id: 'bubble-shooter',
		privacyUrl: 'https://lamian.dev/bubble-shooter-privacy.html',
		category: 'Casual',
		rating: null,
		downloads: '10+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.bubbleshooter',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'Bắn Bóng: Bubble Shooter',
			tagline: 'Ngắm, bắn và làm nổ bóng – game bắn bóng cổ điển thư giãn',
			description:
				'Ghép từ 3 bóng cùng màu để làm nổ, phá điểm treo để cả cụm bóng rơi và dọn sạch bàn trước khi hết lượt bắn. Chơi offline mọi lúc.',
			longDescription:
				'Bubble Shooter là trò chơi bắn bóng cổ điển, dễ chơi nhưng khó cưỡng:\n\n• Kéo để ngắm, thả tay để bắn: ghép từ 3 bóng cùng màu trở lên để làm nổ.\n• Hàng nghìn màn chơi với độ khó tăng dần, đạt tối đa 3 sao mỗi màn.\n• Chế độ Vô tận, thử thách hằng ngày và huy hiệu sưu tầm.\n• Chơi offline, không quảng cáo, không mua trong ứng dụng.',
			categoryLabel: 'Bắn bóng',
			reviewsCount: 'Mới ra mắt',
			badge: '🫧 Mới',
			features: [
				'Hàng nghìn màn chơi, tối đa 3 sao mỗi màn',
				'Chế độ Vô tận và thử thách hằng ngày',
				'Bóng bóng bẩy với nhiều giao diện đẹp mắt',
				'Không quảng cáo, không mua trong ứng dụng'
			]
		},
		en: {
			title: 'Bubble Shooter: Pop & Match',
			tagline: 'Aim, shoot and pop – a classic, relaxing bubble puzzle',
			description:
				'Match 3 or more bubbles of the same color, cut the bubbles holding a cluster to drop them all, and clear the board before you run out of shots. Plays offline.',
			longDescription:
				'Bubble Shooter is a classic bubble puzzle that is easy to learn and satisfying to master:\n\n• Drag to aim, release to shoot: match 3 or more bubbles of the same color to pop them.\n• Thousands of levels with a smooth difficulty curve and up to 3 stars on each.\n• Endless mode, a daily challenge and collectible badges.\n• Plays offline, with no ads and no in-app purchases.',
			categoryLabel: 'Bubble Shooter',
			reviewsCount: 'New release',
			badge: '🫧 New',
			features: [
				'Thousands of levels with up to 3 stars each',
				'Endless mode and a daily challenge',
				'Glossy bubbles and themes',
				'No ads and no in-app purchases'
			]
		}
	},
	{
		id: 'chess-kingdom',
		privacyUrl: 'https://lamian.dev/chess-privacy.html',
		category: 'Brain',
		rating: null,
		downloads: '5+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.chessboard',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'Chess Kingdom: Cờ Vua 3D',
			tagline: 'Cờ vua 3D tươi sáng: đấu máy, giải câu đố và học cờ từng bước',
			description:
				'Đấu với 5 đối thủ máy từ người mới đến chuyên gia, giải 700 câu đố từ Lichess, học 42 bài cờ hoặc chơi hai người trên một máy.',
			longDescription:
				'Chess Kingdom là game cờ vua 3D ấm áp, chơi chỉ bằng một ngón tay:\n\n• Đấu với máy: 5 đối thủ có tính cách riêng (Sprout, Fern, Juniper, Oak, Cedar), có gợi ý, đi lại và chấm độ chính xác sau mỗi ván.\n• Câu đố: 700 câu đố từ cơ sở dữ liệu mở của Lichess, câu đố mỗi ngày và 13 chủ đề chiến thuật.\n• Học cờ: 42 bài học trong 6 chương với bài tập ngay trên bàn cờ.\n• Chơi với bạn: hai người một máy, có đồng hồ cờ và 10 giao diện bàn cờ.',
			categoryLabel: 'Cờ vua',
			reviewsCount: 'Mới ra mắt',
			badge: '♟ Mới',
			features: [
				'5 đối thủ máy từ người mới đến chuyên gia',
				'700 câu đố Lichess và câu đố mỗi ngày',
				'42 bài học cờ có bài tập tương tác',
				'Chơi hai người trên một máy, có đồng hồ cờ'
			]
		},
		en: {
			title: 'Chess Kingdom: 3D Chess',
			tagline: 'Bright 3D chess: play the computer, solve puzzles, learn step by step',
			description:
				'Play 5 computer opponents from beginner to expert, solve 700 puzzles from Lichess, follow 42 lessons or play a friend on one device.',
			longDescription:
				'Chess Kingdom is a warm 3D chess game you play with one finger:\n\n• Play the computer: 5 opponents with their own personalities (Sprout, Fern, Juniper, Oak, Cedar), with hints, takebacks and an accuracy score after every game.\n• Puzzles: 700 puzzles from the open Lichess database, a daily puzzle and 13 tactical themes.\n• Learn chess: 42 lessons in 6 chapters with exercises right on the board.\n• Play a friend: two players on one device, with a chess clock and 10 board themes.',
			categoryLabel: 'Chess',
			reviewsCount: 'New release',
			badge: '♟ New',
			features: [
				'5 computer opponents from beginner to expert',
				'700 Lichess puzzles and a daily puzzle',
				'42 interactive chess lessons',
				'Two-player mode on one device with a chess clock'
			]
		}
	},
	{
		id: 'chinese-chess',
		privacyUrl: 'https://lamian.dev/chinese-chess-privacy.html',
		category: 'Brain',
		rating: null,
		downloads: '5+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.chinesechess',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'Cờ Tướng 3D: Đấu Trí Cùng Máy',
			tagline: 'Cờ Tướng trên bàn cờ 3D đẹp mắt – đấu máy mọi lúc, không cần mạng',
			description:
				'Đấu máy với 4 cấp độ từ Dễ đến Đại sư, giải cờ thế chiếu bí và xem lại ván đấu từng nước. Đầy đủ luật Cờ Tướng, chơi offline.',
			longDescription:
				'Cờ Tướng (象棋) trên bàn cờ 3D với quân trượt êm và âm thanh chân thực:\n\n• Đấu với máy: 4 cấp độ Dễ, Trung bình, Khó và Đại sư, có gợi ý, đi lại và thanh đánh giá thế cờ.\n• Cờ thế: 14 bài chiếu bí trong 1, 2 hoặc 3 nước đã được kiểm chứng.\n• Đầy đủ luật: lộ mặt tướng, cản chân mã, cản mắt tượng, chiếu dai, đuổi dai và luật 60 nước được xử lý tự động.\n• Xem lại ván, thống kê thắng thua và 5 giao diện bàn cờ.',
			categoryLabel: 'Cờ Tướng',
			reviewsCount: 'Mới ra mắt',
			badge: '♜ Mới',
			features: [
				'4 cấp độ máy từ Dễ đến Đại sư',
				'14 bài cờ thế chiếu bí',
				'Đầy đủ luật Cờ Tướng, xử lý chiếu dai tự động',
				'Xem lại ván đấu và 5 giao diện bàn cờ'
			]
		},
		en: {
			title: 'Chinese Chess Kingdom: Xiangqi',
			tagline: 'Xiangqi on a beautiful 3D board – play the computer anytime, offline',
			description:
				'Play the computer on 4 levels from Easy to Master, solve checkmate puzzles and review your games move by move. Full Xiangqi rules, plays offline.',
			longDescription:
				'Xiangqi (Chinese chess, 象棋) on a 3D board with gliding pieces and satisfying sounds:\n\n• Play the computer: Easy, Medium, Hard and Master, with hints, undo and an evaluation bar.\n• Checkmate puzzles: 14 hand-checked mates in 1, 2 or 3 moves.\n• Full rules: flying general, horse and elephant blocking, cannon screens, perpetual check and chase, and the 60-move rule are judged automatically.\n• Game review, statistics for every level and 5 board themes.',
			categoryLabel: 'Xiangqi',
			reviewsCount: 'New release',
			badge: '♜ New',
			features: [
				'4 computer levels from Easy to Master',
				'14 checkmate puzzles',
				'Full Xiangqi rules, judged automatically',
				'Move-by-move game review and 5 board themes'
			]
		}
	},
	{
		id: 'jigsaw-kids',
		privacyUrl: 'https://lamian.dev/jigsaw-puzzle-kids-privacy.html',
		category: 'Puzzle',
		rating: null,
		downloads: '1+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.jigsawkids',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'Jigsaw Đảo Mây - Xếp hình bé',
			tagline: 'Cùng Bé Mây ghép những bức tranh xếp hình đáng yêu',
			description:
				'Hơn 800 tranh vẽ tay cho bé 3–8 tuổi, mảnh to dễ kéo thả, có khu vực phụ huynh. Không quảng cáo, không mua trong ứng dụng, chơi offline.',
			longDescription:
				'Jigsaw Đảo Mây giúp bé mầm non và tiểu học rèn quan sát, kiên nhẫn và khéo tay:\n\n• Hơn 800 tranh vẽ tay: động vật, thiên nhiên, xe cộ, Việt Nam, cổ tích, học đếm, màu sắc.\n• Hai nhóm tuổi: 3–5 tuổi (4–12 mảnh) và 6–8 tuổi (12–36 mảnh).\n• Cốt truyện nhiều chương, thử thách mỗi ngày, trò Ghép bóng và sưu tầm sticker.\n• Khu vực phụ huynh: chọn số mảnh, gợi ý tự động, hút mảnh và giới hạn thời gian chơi.',
			categoryLabel: 'Xếp hình cho bé',
			reviewsCount: 'Mới ra mắt',
			badge: '🧩 Cho bé',
			features: [
				'Hơn 800 tranh vẽ tay nhiều chủ đề',
				'Hai nhóm tuổi 3–5 và 6–8, mảnh to dễ kéo',
				'Khu vực phụ huynh và giới hạn thời gian chơi',
				'Không quảng cáo, không thu thập dữ liệu'
			]
		},
		en: {
			title: 'Little Cloud Jigsaw for Kids',
			tagline: 'Join Little Cloud and put together adorable jigsaw puzzles',
			description:
				'800+ hand-drawn pictures for kids aged 3–8, with big easy-to-drag pieces and a parents area. No ads, no in-app purchases, plays offline.',
			longDescription:
				'Little Cloud Jigsaw helps preschool and early-school kids practice observation, patience and fine motor skills:\n\n• 800+ hand-drawn pictures: animals, nature, vehicles, fairy tales, counting and colors.\n• Two age groups: 3–5 (4–12 pieces) and 6–8 (12–36 pieces).\n• Story chapters, a daily challenge, a shape matching game and a sticker collection.\n• Parents area: piece count, auto hints, magnet pieces and a daily play-time limit.',
			categoryLabel: 'Kids Jigsaw',
			reviewsCount: 'New release',
			badge: '🧩 For Kids',
			features: [
				'800+ hand-drawn pictures in many themes',
				'Two age groups, 3–5 and 6–8, with big pieces',
				'Parents area with a daily play-time limit',
				'No ads, no in-app purchases, no data collection'
			]
		}
	},
	{
		id: 'million-quest',
		privacyUrl: 'https://lamian.dev/millionaires-privacy.html',
		category: 'Brain',
		rating: null,
		downloads: '10+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.millionaires',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'Million Quest: Đố vui',
			tagline: 'Trả lời đúng 15 câu liên tiếp để leo lên 1.000.000 $',
			description:
				'Trò chơi đố vui trắc nghiệm với thang tiền thưởng, mốc an toàn và bốn quyền trợ giúp. Khoảng 770 câu hỏi mỗi ngôn ngữ, chơi offline.',
			longDescription:
				'Million Quest có một mục tiêu rõ ràng: trả lời đúng 15 câu trắc nghiệm liên tiếp và leo từ 100 $ lên 1.000.000 $:\n\n• Mốc an toàn ở câu 5 và câu 10, có thể dừng cuộc chơi để giữ tiền thưởng.\n• Bốn quyền trợ giúp: 50:50, hỏi ý kiến khán giả, gọi chuyên gia và đổi câu hỏi.\n• Câu hỏi Thế giới, câu hỏi về một trong 48 quốc gia hoặc kết hợp cả hai.\n• 20 ngôn ngữ, chơi offline.',
			categoryLabel: 'Đố vui',
			reviewsCount: 'Mới ra mắt',
			badge: '💰 Mới',
			features: [
				'15 câu hỏi leo thang tiền thưởng tới 1.000.000 $',
				'Bốn quyền trợ giúp và mốc an toàn',
				'Câu hỏi về 48 quốc gia',
				'20 ngôn ngữ, chơi offline'
			]
		},
		en: {
			title: 'Million Quest: Trivia Quiz',
			tagline: 'Answer 15 questions in a row and climb to $1,000,000',
			description:
				'A multiple-choice quiz with a prize ladder, safe levels and four lifelines. Around 770 questions per language, plays offline.',
			longDescription:
				'Million Quest has one simple goal: answer 15 multiple-choice questions in a row and climb the prize ladder from $100 to $1,000,000:\n\n• Safe levels at questions 5 and 10, and you can walk away with what you have won.\n• Four lifelines: 50:50, Ask the Audience, Call an Expert and Swap Question.\n• World questions, questions about one of 48 countries, or a mix of both.\n• 20 languages, plays offline.',
			categoryLabel: 'Trivia Quiz',
			reviewsCount: 'New release',
			badge: '💰 New',
			features: [
				'15 questions up a prize ladder to $1,000,000',
				'Four lifelines and two safe levels',
				'Local questions about 48 countries',
				'20 languages, plays offline'
			]
		}
	},
	{
		id: 'quizland',
		privacyUrl: 'https://lamian.dev/quizland-privacy.html',
		category: 'Brain',
		rating: null,
		downloads: '1+',
		ageRating: '10+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.apps.quiz_land',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'QuizLand: Đố Vui Mê Cung',
			tagline: 'Hành trình đố vui tri thức trong những mê cung đầy màu sắc',
			description:
				'Mỗi màn là một mê cung: trả lời đúng để mở ô bên cạnh, chọn đường và tìm lối ra. Không giới hạn thời gian, có thẻ "Bạn có biết?" sau mỗi câu.',
			longDescription:
				'QuizLand biến đố vui thành một cuộc phiêu lưu qua các mê cung tri thức:\n\n• Câu hỏi thuộc 6 chủ đề: Khoa học & Vũ trụ, Lịch sử, Địa lý, Nghệ thuật & Văn học, Giải trí & Điện ảnh, Thế giới Tự nhiên.\n• Hàng trăm màn chơi, mỗi khu vực 12 màn, với 3 mức độ khó.\n• Bốn quyền trợ giúp: 50:50, Bỏ qua, Cơ hội x2 và Khán giả.\n• Thẻ "Bạn có biết?" sau mỗi câu hỏi để vừa chơi vừa học.',
			categoryLabel: 'Đố vui',
			reviewsCount: 'Mới ra mắt',
			badge: '🦊 Mới',
			features: [
				'Câu hỏi thuộc 6 chủ đề kiến thức',
				'Hàng trăm màn mê cung, không giới hạn thời gian',
				'Bốn quyền trợ giúp và 3 mức độ khó',
				'Thẻ "Bạn có biết?" sau mỗi câu hỏi'
			]
		},
		en: {
			title: 'QuizLand: Trivia Maze',
			tagline: 'A trivia adventure through colorful knowledge mazes',
			description:
				'Every level is a maze: answer correctly to unlock neighboring tiles, pick your path and reach the exit. No time limit, with a "Did you know?" card after every question.',
			longDescription:
				'QuizLand turns trivia into an adventure through knowledge mazes:\n\n• 1000+ questions in 6 topics: Science & Space, History, Geography, Art & Literature, Entertainment & Film, and Nature.\n• Hundreds of levels, 12 per region, on 3 difficulty levels.\n• Four lifelines: 50:50, Skip, Double Chance and Audience.\n• A "Did you know?" card after every question.',
			categoryLabel: 'Trivia',
			reviewsCount: 'New release',
			badge: '🦊 New',
			features: [
				'1000+ questions in 6 topics',
				'Hundreds of maze levels with no time limit',
				'Four lifelines and 3 difficulty levels',
				'"Did you know?" cards after every question'
			]
		}
	},
	{
		id: 'solitaire-collection',
		privacyUrl: 'https://lamian.dev/solitaire-collection-privacy.html',
		category: 'Casual',
		rating: null,
		downloads: '10+',
		ageRating: '3+',
		featured: false,
		googlePlayUrl: 'https://play.google.com/store/apps/details?id=dev.lamian.games.solitaire',
		appStoreUrl: 'https://apps.apple.com',
		releaseDate: '2026',
		size: null,
		vi: {
			title: 'Solitaire: Tuyển Tập Bài',
			tagline: '9 trò chơi bài cổ điển trong một ứng dụng gọn gàng, thư giãn',
			description:
				'Klondike, Spider, FreeCell, Pyramid, TriPeaks và nhiều trò khác. Lá bài to dễ nhìn, hoàn tác không giới hạn, thử thách hằng ngày.',
			longDescription:
				'Solitaire Collection gom 9 trò chơi bài cổ điển vào một ứng dụng:\n\n• Klondike (rút 1 hoặc 3, tính điểm Vegas), Spider (1, 2 hoặc 4 chất), FreeCell, Pyramid, TriPeaks, Golf, Yukon, Canfield và Forty Thieves.\n• Lá bài to, kéo thả hoặc chạm để tự di chuyển, chơi được màn hình dọc và ngang.\n• Hoàn tác không giới hạn, gợi ý, thử thách hằng ngày và cấp độ XP.\n• Mở khóa mặt sau bài và chủ đề bàn chơi, thống kê chi tiết từng trò.',
			categoryLabel: 'Bài Solitaire',
			reviewsCount: 'Mới ra mắt',
			badge: '♠ Mới',
			features: [
				'9 trò chơi bài cổ điển trong một',
				'Lá bài to, kéo thả hoặc chạm để đi',
				'Hoàn tác không giới hạn và gợi ý',
				'Thử thách hằng ngày, cấp độ XP và thống kê'
			]
		},
		en: {
			title: 'Solitaire Collection',
			tagline: '9 classic card games in one clean, relaxing app',
			description:
				'Klondike, Spider, FreeCell, Pyramid, TriPeaks and more. Big easy-to-read cards, unlimited undo and daily challenges.',
			longDescription:
				'Solitaire Collection brings 9 classic card games together in one app:\n\n• Klondike (Draw 1 or 3, optional Vegas scoring), Spider (1, 2 or 4 suits), FreeCell, Pyramid, TriPeaks, Golf, Yukon, Canfield and Forty Thieves.\n• Big cards, drag and drop or tap to move, in portrait and landscape.\n• Unlimited undo, hints, daily challenges and XP levels.\n• Unlockable card backs and table themes, with detailed statistics for every game.',
			categoryLabel: 'Solitaire',
			reviewsCount: 'New release',
			badge: '♠ New',
			features: [
				'9 classic card games in one',
				'Big cards, drag and drop or tap to move',
				'Unlimited undo and hints',
				'Daily challenges, XP levels and statistics'
			]
		}
	}
];

export function getGames(lang: Locale = 'en'): Game[] {
	return RAW_GAMES.map((game) => {
		const localeData = lang === 'en' || lang === 'vi' ? game[lang] : GAME_TEXT[lang][game.id];
		return {
			id: game.id,
			title: localeData.title,
			tagline: localeData.tagline,
			description: localeData.description,
			longDescription: localeData.longDescription,
			category: game.category,
			categoryLabel: localeData.categoryLabel,
			rating: game.rating,
			reviewsCount: localeData.reviewsCount,
			downloads: game.downloads,
			ageRating: game.ageRating,
			featured: game.featured,
			badge: (localeData as { badge?: string }).badge,
			...GAME_MEDIA[game.id][lang === 'vi' ? 'vi' : 'en'],
			features: localeData.features,
			privacyUrl: game.privacyUrl,
			policyPage: Object.hasOwn(PRIVACY, game.id),
			googlePlayUrl: game.googlePlayUrl,
			appStoreUrl: game.appStoreUrl,
			releaseDate: game.releaseDate,
			size: game.size
		};
	});
}

export function getStudioInfo(lang: Locale = 'en') {
	const t = UI_TRANSLATIONS[lang].studio;
	return { name: 'Milaan (Lamian Games)', description: t.description, stats: [ {value:`${RAW_GAMES.length}+`,label:t.games}, {value:'100K+',label:t.downloads}, {value:'4.8 ★',label:t.rating}, {value:'100%',label:t.offline} ], milestones: [ {year:'2023',title:t.milestone1,desc:t.milestone1Desc}, {year:'2024',title:t.milestone2,desc:t.milestone2Desc}, {year:'2024',title:t.milestone3,desc:t.milestone3Desc}, {year:'2025+',title:t.milestone4,desc:t.milestone4Desc} ] };
}

// Backward compatibility
export const GAMES = getGames('en');
export const STUDIO_INFO = getStudioInfo('en');
