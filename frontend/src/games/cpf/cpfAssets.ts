import { DEFAULT_PALETTE } from '../common/palette'

// Manifest asset của CPF Game v2.0.0 (docs/cpf-game-v2.0.0.md mục 5): ánh xạ assetId sang file trong public/assets.
// Id chưa có file trả null; renderer vẽ hình thay thế có nhãn để game vẫn chơi được.
// Nguồn và giấy phép từng thư mục: public/assets/LICENSES.md (OpenMoji CC BY-SA 4.0, Microsoft Fluent Emoji MIT).

const ASSET_FILES: Record<string, string> = {
  'bg.farm': '/assets/themes/farm/bg-farm.svg',
  'bg.ocean': '/assets/themes/ocean/bg-ocean.svg',
  'bg.jungle': '/assets/themes/jungle/bg-jungle.svg',
  'bg.space': '/assets/themes/space/bg-space.svg',
  'bg.road': '/assets/custom/bg-road.svg',
  'bg.river': '/assets/custom/bg-river.svg',
  'bg.classroom': '/assets/custom/bg-classroom.svg',
  'bg.schoolyard': '/assets/custom/bg-schoolyard.svg',
  'bg.village_market': '/assets/custom/bg-village-market.svg',
  'mascot.leo': '/assets/mascots/leo.svg',
  'mascot.mimi': '/assets/mascots/mimi.svg',
  'mascot.pippy': '/assets/mascots/pippy.svg',
  'mascot.sam': '/assets/mascots/sam.svg',
  // Nhạc nền CC0 (OpenGameArt), xem LICENSES.md.
  'music.happy': '/assets/music/music-happy.mp3',
  'music.cute': '/assets/music/music-cute.ogg',
  'music.calm': '/assets/music/music-calm.ogg',
  'music.playful': '/assets/music/music-playful.ogg',
  'music.energetic': '/assets/music/music-energetic.ogg',
  'animal.bird': '/assets/animals/bird.svg',
  'animal.cat': '/assets/animals/cat.svg',
  'animal.dog': '/assets/animals/dog.svg',
  'animal.duck': '/assets/animals/duck.svg',
  'animal.fish': '/assets/animals/fish.svg',
  'animal.rabbit': '/assets/animals/rabbit.svg',
  'fruit.apple': '/assets/fruits/apple.svg',
  'fruit.banana': '/assets/fruits/banana.svg',
  'fruit.orange': '/assets/fruits/orange.svg',
  'fruit.strawberry': '/assets/fruits/strawberry.svg',
  'fruit.watermelon': '/assets/fruits/watermelon.svg',
  'object.ball': '/assets/objects/ball.svg',
  'object.balloon': '/assets/fluent/object-balloon.svg',
  'object.candy': '/assets/objects/candy.svg',
  'object.car': '/assets/objects/car.svg',
  'object.flower': '/assets/objects/flower.svg',
  'object.heart': '/assets/objects/heart.svg',
  'object.star': '/assets/objects/star.svg',
  'farm.barn': '/assets/themes/farm/barn.svg',
  'farm.carrot': '/assets/themes/farm/carrot.svg',
  'farm.chicken': '/assets/themes/farm/chicken.svg',
  'farm.cow': '/assets/themes/farm/cow.svg',
  'farm.pig': '/assets/themes/farm/pig.svg',
  'farm.sheep': '/assets/themes/farm/sheep.svg',
  'jungle.elephant': '/assets/themes/jungle/elephant.svg',
  'jungle.giraffe': '/assets/themes/jungle/giraffe.svg',
  'jungle.monkey': '/assets/themes/jungle/monkey.svg',
  'jungle.tiger': '/assets/themes/jungle/tiger.svg',
  'jungle.tree': '/assets/themes/jungle/tree.svg',
  'sea.clownfish': '/assets/themes/ocean/clownfish.svg',
  'sea.coral': '/assets/themes/ocean/coral.svg',
  'sea.dolphin': '/assets/themes/ocean/dolphin.svg',
  'sea.octopus': '/assets/themes/ocean/octopus.svg',
  'sea.starfish': '/assets/themes/ocean/starfish.svg',
  'sea.turtle': '/assets/themes/ocean/turtle.svg',
  'space.alien': '/assets/themes/space/alien.svg',
  'space.meteor': '/assets/themes/space/meteor.svg',
  'space.planet': '/assets/themes/space/planet.svg',
  'space.rocket': '/assets/themes/space/rocket.svg',
  'space.ufo': '/assets/themes/space/ufo.svg',
  'object.basket': '/assets/fluent/object-basket.svg',
  'object.boat': '/assets/fluent/object-boat.svg',
  'object.bow': '/assets/fluent/object-bow.svg',
  'object.target': '/assets/themes/farm/wooden-target-v1.svg',
  'object.sign': '/assets/fluent/object-sign.svg',
  'object.box': '/assets/fluent/object-box.svg',
  // Mở rộng 2026-12-03: hình có sẵn trong danh mục chung, theo các mô tả CPF mẫu (diều, bướm, tàu hỏa, mầm cây...).
  'animal.butterfly': '/assets/fluent/animal-butterfly.svg',
  'animal.bee': '/assets/fluent/animal-bee.svg',
  'animal.frog': '/assets/fluent/animal-frog.svg',
  'animal.snail': '/assets/fluent/animal-snail.svg',
  'animal.owl': '/assets/fluent/animal-owl.svg',
  'animal.parrot': '/assets/fluent/animal-parrot.svg',
  'animal.penguin': '/assets/fluent/animal-penguin.svg',
  'jungle.lion': '/assets/fluent/animal-lion.svg',
  'jungle.snake': '/assets/fluent/animal-snake.svg',
  'jungle.zebra': '/assets/fluent/animal-zebra.svg',
  'jungle.crocodile': '/assets/fluent/animal-crocodile.svg',
  'sea.whale': '/assets/fluent/animal-whale.svg',
  'sea.crab': '/assets/fluent/animal-crab.svg',
  'sea.shark': '/assets/fluent/animal-shark.svg',
  'farm.horse': '/assets/fluent/animal-horse.svg',
  'farm.goat': '/assets/fluent/animal-goat.svg',
  'farm.rice': '/assets/fluent/plant-rice.svg',
  'fruit.grapes': '/assets/fluent/food-grapes.svg',
  'fruit.mango': '/assets/fluent/food-mango.svg',
  'fruit.pineapple': '/assets/fluent/food-pineapple.svg',
  'vehicle.bus': '/assets/fluent/object-bus.svg',
  'vehicle.bicycle': '/assets/fluent/object-bicycle.svg',
  'vehicle.airplane': '/assets/fluent/object-airplane.svg',
  'vehicle.ship': '/assets/fluent/object-ship.svg',
  'vehicle.tractor': '/assets/fluent/object-tractor.svg',
  'vehicle.truck': '/assets/fluent/object-truck.svg',
  'vehicle.motorcycle': '/assets/fluent/object-motorcycle.svg',
  'vehicle.helicopter': '/assets/fluent/object-helicopter.svg',
  'vehicle.train': '/assets/fluent/object-train.svg',
  'object.kite': '/assets/fluent/object-kite.svg',
  'object.seedling': '/assets/fluent/plant-seedling.svg',
  'object.sunflower': '/assets/fluent/plant-sunflower.svg',
  'object.tulip': '/assets/fluent/plant-tulip.svg',
  'object.house': '/assets/fluent/object-house.svg',
  'object.school': '/assets/fluent/object-school.svg',
  'object.book': '/assets/fluent/object-book.svg',
  'object.pencil': '/assets/fluent/object-pencil.svg',
  'object.gift': '/assets/fluent/object-gift.svg',
  'object.cloud': '/assets/fluent/object-cloud.svg',
  'object.sun': '/assets/fluent/object-sun.svg',
  'object.umbrella': '/assets/fluent/object-umbrella.svg',
  'object.rainbow': '/assets/fluent/weather-rainbow.svg',
  'object.clock': '/assets/fluent/object-clock.svg',
  'object.drum': '/assets/fluent/object-drum.svg',
  'object.guitar': '/assets/fluent/object-guitar.svg',
  'object.scissors': '/assets/fluent/object-scissors.svg',
  'object.watering_can': '/assets/custom/object-watering-can.svg',
  'object.tshirt': '/assets/fluent/clothes-tshirt.svg',
  'object.dress': '/assets/fluent/clothes-dress.svg',
  'object.coat': '/assets/fluent/clothes-coat.svg',
  'object.socks': '/assets/fluent/clothes-socks.svg',
  'object.shoes': '/assets/fluent/clothes-shoes.svg',
  'object.beanie': '/assets/custom/clothes-beanie.svg',
  // Tải thêm từ Fluent Emoji (MIT) cho các mô tả CPF mẫu: cho cá voi ăn, thuyền tới đảo, thỏ qua sông, leo núi, đá bóng, ném vòng.
  'object.trash_bin': '/assets/fluent/object-wastebasket.svg',
  'object.island': '/assets/fluent/object-desert-island.svg',
  'object.rock': '/assets/fluent/object-rock.svg',
  'object.mountain': '/assets/fluent/object-mountain.svg',
  'object.soccer_goal': '/assets/fluent/object-goal-net.svg',
  'object.ring_buoy': '/assets/fluent/object-ring-buoy.svg',
  'object.wave': '/assets/fluent/object-water-wave.svg',
  // Tự vẽ (tủ quần áo, cọc ném vòng) và nhóm ui tải từ Fluent Emoji (MIT): cúp, huy chương, dấu tích, mũi tên, lấp lánh.
  'object.wardrobe': '/assets/custom/object-wardrobe.svg',
  'object.ring_toss': '/assets/custom/object-ring-toss.svg',
  'ui.trophy': '/assets/fluent/ui-trophy.svg',
  'ui.medal': '/assets/fluent/ui-medal.svg',
  'ui.check': '/assets/fluent/ui-check.svg',
  'ui.arrow_left': '/assets/fluent/ui-arrow-left.svg',
  'ui.arrow_right': '/assets/fluent/ui-arrow-right.svg',
  'ui.sparkles': '/assets/fluent/ui-sparkles.svg',
}

/** Đường dẫn file của asset, hoặc null khi manifest chưa có (vẽ hình thay thế). */
export function assetUrl(assetId: string | undefined): string | null {
  return (assetId && ASSET_FILES[assetId]) || null
}

// Game không chọn musicId thì lấy nhạc theo nền (AI không sinh musicId: schema đầu ra của AI không có trường này).
const MUSIC_BY_BACKGROUND: Record<string, string> = {
  'bg.farm': 'music.cute',
  'bg.ocean': 'music.calm',
  'bg.jungle': 'music.playful',
  'bg.space': 'music.calm',
  'bg.road': 'music.energetic',
  'bg.river': 'music.happy',
  'bg.classroom': 'music.calm',
  'bg.schoolyard': 'music.playful',
  'bg.village_market': 'music.cute',
}

export function musicIdFor(world: { backgroundId: string; musicId?: string }): string | undefined {
  return world.musicId ?? MUSIC_BY_BACKGROUND[world.backgroundId]
}

// Tiếng vật thật (CC0/Public Domain, xem LICENSES.md) phát khi trẻ chạm, bắt hoặc thả vật. Không thuộc contract CPF:
// frontend tự gắn theo assetId; vật không có tiếng rõ ràng (cá sấu, cá heo, đồ vật...) thì im.
const OBJECT_SOUNDS: Record<string, string> = {
  'animal.cat': 'cat.mp3',
  'animal.dog': 'dog.mp3',
  'animal.duck': 'duck.mp3',
  'animal.bird': 'bird.mp3',
  'animal.frog': 'frog.mp3',
  'animal.bee': 'bee.mp3',
  'animal.owl': 'owl.mp3',
  'animal.parrot': 'parrot.mp3',
  'animal.penguin': 'penguin.ogg',
  'farm.chicken': 'chicken.mp3',
  'farm.cow': 'cow.mp3',
  'farm.pig': 'pig.mp3',
  'farm.sheep': 'sheep.mp3',
  'farm.horse': 'horse.mp3',
  'farm.goat': 'goat.mp3',
  'jungle.elephant': 'elephant.ogg',
  'jungle.monkey': 'monkey.mp3',
  'jungle.tiger': 'tiger.mp3',
  'jungle.lion': 'lion.ogg',
  'jungle.snake': 'snake.mp3',
  'sea.whale': 'whale.ogg',
  'vehicle.bus': 'bus.mp3',
  'vehicle.truck': 'truck.mp3',
  'vehicle.motorcycle': 'motorcycle.mp3',
  'vehicle.bicycle': 'bicycle.mp3',
  'vehicle.airplane': 'airplane.mp3',
  'vehicle.train': 'train.mp3',
  'vehicle.ship': 'ship.mp3',
  'vehicle.helicopter': 'helicopter.mp3',
  'vehicle.tractor': 'tractor.mp3',
  'space.rocket': 'rocket.mp3',
  'space.ufo': 'ufo.ogg',
}

/** Đường dẫn tiếng vật thật của asset, hoặc null khi vật không có tiếng. */
export function objectSoundUrl(assetId: string | undefined): string | null {
  const file = assetId && OBJECT_SOUNDS[assetId]
  return file ? `/assets/sfx/objects/object-${file}` : null
}

export const OBJECT_SOUND_IDS: readonly string[] = Object.keys(OBJECT_SOUNDS)

export const KNOWN_ASSET_IDS: readonly string[] = Object.keys(ASSET_FILES)

// Màu nền thay thế theo nhóm asset (lấy từ bảng màu chung, không viết cứng mã màu) để vật thiếu hình vẫn phân biệt được nhóm.
export function fallbackColor(assetId: string): string {
  const group = assetId.split('.')[0]
  const colors = DEFAULT_PALETTE.linkColors
  let sum = 0
  for (const ch of group) sum += ch.charCodeAt(0)
  return colors[sum % colors.length]
}
