/* Lucky Castaway - game content. Edit this file to add crops, dishes, fish and quests! */
(function () {
  const G = window.G;

  const D = (G.DATA = {});

  // XP needed to go from `level` to `level+1`
  D.xpFor = (level) => Math.floor(16 * Math.pow(level, 1.45));

  // Tabs/areas and the level they unlock at
  D.areas = {
    farm: { level: 1 },
    cafe: { level: 2, buildCost: 100, name: 'Garden Resto & Bar' },
    aqua: { level: 4, buildCost: 300, name: 'Fish Pond' },
  };

  // Unlockable player cosmetics. Purchases are stored in the player's save.
  D.cosmetics = [
    {id:'hair_swept',category:'hairStyle',label:'Island Sweep',value:'swept',icon:'💇',level:1,cost:0},{id:'hair_bob',category:'hairStyle',label:'Soft Bob',value:'bob',icon:'💇🏻',level:2,cost:120},{id:'hair_messy',category:'hairStyle',label:'Messy Waves',value:'messy',icon:'🧑',level:3,cost:180},{id:'hair_short',category:'hairStyle',label:'Short Cut',value:'short',icon:'✂️',level:4,cost:220},{id:'hair_longWavy',category:'hairStyle',label:'Long Waves',value:'longWavy',icon:'💁',level:5,cost:300},{id:'hair_longStraight',category:'hairStyle',label:'Long Straight',value:'longStraight',icon:'💇',level:6,cost:360},{id:'hair_curly',category:'hairStyle',label:'Curly',value:'curly',icon:'🌀',level:7,cost:420},{id:'hair_afro',category:'hairStyle',label:'Natural Afro',value:'afro',icon:'🌺',level:8,cost:500},{id:'hair_braids',category:'hairStyle',label:'Braids',value:'braids',icon:'✨',level:9,cost:600},{id:'hair_bun',category:'hairStyle',label:'Island Bun',value:'bun',icon:'🎀',level:10,cost:700},{id:'hair_locs',category:'hairStyle',label:'Locs',value:'locs',icon:'🌿',level:12,cost:850},{id:'hair_longCurly',category:'hairStyle',label:'Long Curls',value:'longCurly',icon:'💫',level:14,cost:1000},
    {id:'hair_dark',category:'hair',label:'Espresso',value:'#2b1d14',icon:'🟤',level:1,cost:0},{id:'hair_chestnut',category:'hair',label:'Chestnut',value:'#6b3e1e',icon:'🟫',level:3,cost:140},{id:'hair_honey',category:'hair',label:'Honey Blonde',value:'#d4a54a',icon:'🟡',level:6,cost:280},{id:'hair_copper',category:'hair',label:'Copper',value:'#b4441f',icon:'🟠',level:9,cost:420},
    {id:'color_blue',category:'outfitColor',label:'Ocean Blue',value:'#3b82f6',icon:'🔵',level:1,cost:0},{id:'color_pink',category:'outfitColor',label:'Island Pink',value:'#ec4899',icon:'💗',level:1,cost:0},
    {id:'face_round',category:'faceShape',label:'Round',value:'round',icon:'😊',level:1,cost:0},{id:'face_soft',category:'faceShape',label:'Soft',value:'soft',icon:'🙂',level:2,cost:100},{id:'face_oval',category:'faceShape',label:'Oval',value:'oval',icon:'☺️',level:4,cost:180},{id:'face_heart',category:'faceShape',label:'Heart',value:'heart',icon:'💗',level:6,cost:260},{id:'face_broad',category:'faceShape',label:'Broad',value:'broad',icon:'😄',level:8,cost:320},
    {id:'eyes_soft',category:'eyeStyle',label:'Soft Eyes',value:'soft',icon:'👀',level:1,cost:0},{id:'eyes_round',category:'eyeStyle',label:'Big Round',value:'round',icon:'😍',level:2,cost:120},{id:'eyes_cat',category:'eyeStyle',label:'Cat Eyes',value:'cat',icon:'🐱',level:4,cost:220},{id:'eyes_droopy',category:'eyeStyle',label:'Dreamy',value:'droopy',icon:'🥹',level:5,cost:260},{id:'eyes_sleepy',category:'eyeStyle',label:'Sleepy',value:'sleepy',icon:'😴',level:7,cost:320},{id:'eyes_narrow',category:'eyeStyle',label:'Almond',value:'narrow',icon:'✨',level:9,cost:420},{id:'eyes_monolid',category:'eyeStyle',label:'Monolid',value:'monolid',icon:'🌸',level:11,cost:520},
    {id:'iris_brown',category:'eyeColor',label:'Cocoa',value:'#493047',icon:'🟤',level:1,cost:0},{id:'iris_hazel',category:'eyeColor',label:'Hazel',value:'#9a713c',icon:'🟠',level:3,cost:140},{id:'iris_green',category:'eyeColor',label:'Jade',value:'#43866c',icon:'🟢',level:5,cost:220},{id:'iris_blue',category:'eyeColor',label:'Ocean',value:'#438bb5',icon:'🔵',level:7,cost:300},{id:'iris_violet',category:'eyeColor',label:'Violet',value:'#9874bd',icon:'🟣',level:10,cost:420},{id:'iris_amber',category:'eyeColor',label:'Amber',value:'#c17b32',icon:'🟡',level:12,cost:520},
    {id:'mouth_smile',category:'mouthStyle',label:'Sweet Smile',value:'smile',icon:'😊',level:1,cost:0},{id:'mouth_grin',category:'mouthStyle',label:'Big Grin',value:'grin',icon:'😁',level:3,cost:150},{id:'mouth_pout',category:'mouthStyle',label:'Pout',value:'pout',icon:'😗',level:5,cost:220},{id:'mouth_neutral',category:'mouthStyle',label:'Neutral',value:'neutral',icon:'😐',level:7,cost:280},{id:'mouth_cat',category:'mouthStyle',label:'Kitty Smile',value:'cat',icon:'🐱',level:9,cost:380},
    {id:'outfit_casual',category:'outfit',label:'Island Casual',value:'casual',icon:'👕',level:1,cost:0},{id:'outfit_dress',category:'outfit',label:'Summer Dress',value:'dress',icon:'👗',level:2,cost:180},{id:'outfit_overalls',category:'outfit',label:'Garden Overalls',value:'overalls',icon:'🧑‍🌾',level:3,cost:240},{id:'outfit_stripe',category:'outfit',label:'Coastal Stripes',value:'stripe',icon:'👚',level:4,cost:300},{id:'outfit_sailor',category:'outfit',label:'Sailor Outfit',value:'sailor',icon:'⚓',level:6,cost:420},{id:'outfit_jacket',category:'outfit',label:'Explorer Jacket',value:'jacket',icon:'🧥',level:8,cost:560},{id:'outfit_kimono',category:'outfit',label:'Island Kimono',value:'kimono',icon:'🌺',level:11,cost:780},{id:'outfit_vest',category:'outfit',label:'Sunset Vest',value:'vest',icon:'🦺',level:13,cost:900},
    {id:'color_coral',category:'outfitColor',label:'Coral',value:'#e66b72',icon:'🟥',level:2,cost:100},{id:'color_lagoon',category:'outfitColor',label:'Lagoon',value:'#238a9b',icon:'🟦',level:3,cost:120},{id:'color_lavender',category:'outfitColor',label:'Lavender',value:'#9876c7',icon:'🟪',level:4,cost:160},{id:'color_sunshine',category:'outfitColor',label:'Sunshine',value:'#e6b84c',icon:'🟨',level:5,cost:180},{id:'color_leaf',category:'outfitColor',label:'Palm Leaf',value:'#54865b',icon:'🟩',level:7,cost:240},{id:'color_berry',category:'outfitColor',label:'Berry',value:'#ad527c',icon:'💗',level:9,cost:320},{id:'color_sky',category:'outfitColor',label:'Sky Blue',value:'#5598d1',icon:'🌤️',level:11,cost:400},{id:'color_pearl',category:'outfitColor',label:'Pearl',value:'#e9dfc8',icon:'🤍',level:14,cost:520}
  ];
  D.cosmeticCategories = [{id:'hairStyle',label:'Hairstyle'},{id:'hair',label:'Hair Color'},{id:'faceShape',label:'Face'},{id:'eyeStyle',label:'Eyes'},{id:'eyeColor',label:'Eye Color'},{id:'mouthStyle',label:'Mouth'},{id:'outfit',label:'Clothes'},{id:'outfitColor',label:'Clothing Color'}];
  // ---------- FARM ----------
  // time = seconds to grow, yield = items per harvest
  D.crops = [
    { id: 'wheat', name: 'Wheat', icon: '🌾', level: 1, cost: 2, time: 20, yield: 3, xp: 1, sell: 2 },
    { id: 'carrot', name: 'Carrot', icon: '🥕', level: 1, cost: 4, time: 40, yield: 3, xp: 2, sell: 3 },
    { id: 'tomato', name: 'Tomato', icon: '🍅', level: 2, cost: 6, time: 60, yield: 3, xp: 3, sell: 4 },
    { id: 'potato', name: 'Potato', icon: '🥔', level: 3, cost: 6, time: 75, yield: 3, xp: 3, sell: 4 },
    { id: 'coconut', name: 'Coconut', icon: '🥥', level: 3, cost: 8, time: 90, yield: 2, xp: 4, sell: 6 },
    { id: 'corn', name: 'Corn', icon: '🌽', level: 4, cost: 10, time: 120, yield: 3, xp: 5, sell: 6 },
    { id: 'strawberry', name: 'Strawberry', icon: '🍓', level: 5, cost: 14, time: 180, yield: 3, xp: 6, sell: 8 },
    { id: 'cacao', name: 'Cacao', icon: '🍫', level: 6, cost: 18, time: 240, yield: 3, xp: 7, sell: 10 },
    { id: 'pumpkin', name: 'Pumpkin', icon: '🎃', level: 7, cost: 22, time: 300, yield: 2, xp: 9, sell: 14 },
    { id: 'pineapple', name: 'Pineapple', icon: '🍍', level: 8, cost: 26, time: 420, yield: 2, xp: 11, sell: 17 },
    { id: 'grapes', name: 'Grapes', icon: '🍇', level: 9, cost: 30, time: 600, yield: 3, xp: 13, sell: 15 },
    { id: 'banana', name: 'Banana', icon: '🍌', level: 10, cost: 34, time: 900, yield: 3, xp: 16, sell: 18 },
    { id: 'papaya', name: 'Papaya', icon: '🍈', level: 11, cost: 40, time: 1050, yield: 3, xp: 18, sell: 23 },
    { id: 'dragonfruit', name: 'Dragon Fruit', icon: '🍉', level: 12, cost: 48, time: 1200, yield: 3, xp: 20, sell: 27 },
    { id: 'lime', name: 'Island Lime', icon: '🍋', level: 13, cost: 55, time: 1500, yield: 4, xp: 23, sell: 30 },
    { id: 'passionfruit', name: 'Passion Fruit', icon: '🟣', level: 14, cost: 62, time: 1800, yield: 4, xp: 26, sell: 34 },
    { id: 'watermelon', name: 'Watermelon', icon: '🍉', level: 15, cost: 72, time: 2100, yield: 4, xp: 29, sell: 38 },
    { id: 'taro', name: 'Purple Taro', icon: '🍠', level: 16, cost: 82, time: 2400, yield: 4, xp: 32, sell: 43 },
    { id: 'vanilla', name: 'Vanilla Bean', icon: '🌿', level: 17, cost: 95, time: 2700, yield: 4, xp: 36, sell: 48 },
  ];

  // Animals & production buildings on the farm
  D.producers = [
    { id: 'coop', name: 'Chicken Coop', icon: '🐔', product: 'egg', level: 2, cost: 100, feed: { wheat: 2 }, time: 60, yield: 2, xp: 3, wall: '#f5d0a9', roof: '#dc2626', tile: [16, 9] },
    { id: 'mangoTree', name: 'Mango Tree', icon: '🥭', product: 'mango', level: 2, cost: 180, feed: {}, time: 120, yield: 3, xp: 4, type: 'fruitTree', tile: [17, 13] },
    { id: 'dock', name: 'Fishing Dock', icon: '🎣', product: 'fish', level: 3, cost: 160, feed: {}, time: 60, yield: 3, xp: 8, wall: '#a16207', roof: '#0ea5e9', tile: [0, 18] },
    { id: 'barn', name: 'Cow Barn', icon: '🐄', product: 'milk', level: 4, cost: 300, feed: { corn: 1 }, time: 120, yield: 2, xp: 5, wall: '#fef3c7', roof: '#b91c1c', tile: [2, 2] },
    { id: 'guavaTree', name: 'Guava Tree', icon: '🍈', product: 'guava', level: 5, cost: 420, feed: {}, time: 180, yield: 3, xp: 6, type: 'fruitTree', tile: [11, 18] },
    { id: 'hive', name: 'Bee Hive', icon: '🐝', product: 'honey', level: 6, cost: 500, feed: { strawberry: 1 }, time: 180, yield: 2, xp: 6, wall: '#fbbf24', roof: '#92400e', tile: [7, 18] },
    { id: 'coconutTree', name: 'Coconut Grove', icon: '🥥', product: 'coconut', level: 7, cost: 700, feed: {}, time: 210, yield: 3, xp: 7, type: 'fruitTree', tile: [2, 6] },
    { id: 'papayaTree', name: 'Papaya Tree', icon: '🍈', product: 'papaya', level: 11, cost: 1200, feed: {}, time: 300, yield: 3, xp: 10, type: 'fruitTree', tile: [2, 10] },
    { id: 'dragonTree', name: 'Dragon Fruit Trellis', icon: '🍉', product: 'dragonfruit', level: 12, cost: 1650, feed: {}, time: 360, yield: 3, xp: 12, type: 'fruitTree', tile: [4, 18] },
    { id: 'mangroveNursery', name: 'Mangrove Sanctuary', icon: '🦀', product: 'shell', level: 13, cost: 2400, feed: {}, time: 300, yield: 3, xp: 14, type: 'habitat', tile: [1, 14] },
    { id: 'orchidGarden', name: 'Orchid Garden', icon: '🌺', product: 'orchid', level: 15, cost: 3200, feed: {}, time: 360, yield: 3, xp: 16, type: 'habitat', tile: [8, 1] },
  ];

  // Non-crop items (from producers)
  D.products = [
    { id: 'egg', name: 'Egg', icon: '🥚', sell: 4 },
    { id: 'fish', name: 'Fish', icon: '🐟', sell: 6 },
    { id: 'milk', name: 'Milk', icon: '🥛', sell: 7 },
    { id: 'honey', name: 'Honey', icon: '🍯', sell: 10 },
    { id: 'mango', name: 'Mango', icon: '🥭', sell: 9 },
    { id: 'guava', name: 'Guava', icon: '🍈', sell: 11 },
    { id: 'shell', name: 'Mangrove Shell', icon: '🐚', sell: 13 },
    { id: 'orchid', name: 'Island Orchid', icon: '🌺', sell: 16 },
  ];

  // Farm plot expansion
  D.maxPlots = 60;
  D.startPlots = 6;
  D.plotCost = (owned) => { const base = Math.round(40 * Math.pow(1.35, Math.min(owned, 20) - D.startPlots) / 5) * 5; return owned <= 20 ? base : Math.round(base * Math.pow(1.14, owned - 20) / 5) * 5; };
  // Permanent land-development milestones add real usable farm space.
  D.landExpansions = [
    { id: 'southField', name: 'South Garden', level: 5, cost: 900, plots: 10, description: 'Clear the warm, sunny lower meadow for ten more crop beds.' },
    { id: 'eastTerrace', name: 'East Terrace', level: 9, cost: 2600, plots: 10, description: 'Open a second fertile terrace with room for ten more crop beds.' },
    { id: 'mangroveReach', name: 'Mangrove Reach', level: 13, cost: 5200, plots: 10, description: 'Restore the wild outer shoreline, uncover ten coastal plots and open a new habitat district.' },
    { id: 'sunsetCoast', name: 'Sunset Coast', level: 17, cost: 8800, plots: 10, description: 'Open the broad southern coast for ten more crop beds, beachside paths and a sweeping new stretch of island.' },
  ];
  D.farmUpgrades = [
    { id: 'irrigation', name: 'Rainwater Irrigation', icon: '💧', max: 3, costs: [450, 1100, 2400], description: 'Shortens new crop growing time by 10% per level.' },
    { id: 'compost', name: 'Rich Island Compost', icon: '🌿', max: 3, costs: [600, 1500, 3000], description: 'Adds one extra item to every harvest per level.' },
  ];

  // ---------- CAFE ----------
  D.dishes = [
    { id: 'bread', name: 'Fresh Bread', icon: '🍞', level: 2, ing: { wheat: 3 }, time: 30, servings: 4, price: 12, xp: 2 },
    { id: 'salad', name: 'Garden Salad', icon: '🥗', level: 2, ing: { tomato: 2, carrot: 2 }, time: 45, servings: 4, price: 18, xp: 3 },
    { id: 'omelette', name: 'Omelette', icon: '🍳', level: 3, ing: { egg: 2, tomato: 1 }, time: 50, servings: 4, price: 22, xp: 3 },
    { id: 'fries', name: 'Island Fries', icon: '🍟', level: 3, ing: { potato: 3 }, time: 60, servings: 5, price: 20, xp: 3 },
    { id: 'taco', name: 'Fish Taco', icon: '🌮', level: 4, ing: { fish: 1, tomato: 1, corn: 1 }, time: 75, servings: 4, price: 30, xp: 4 },
    { id: 'pancakes', name: 'Pancakes', icon: '🥞', level: 4, ing: { wheat: 2, egg: 2, milk: 1 }, time: 90, servings: 5, price: 35, xp: 5 },
    { id: 'popcorn', name: 'Popcorn', icon: '🍿', level: 5, ing: { corn: 3 }, time: 60, servings: 6, price: 25, xp: 4 },
    { id: 'shake', name: 'Berry Shake', icon: '🥤', level: 5, ing: { strawberry: 2, milk: 1 }, time: 90, servings: 5, price: 38, xp: 5 },
    { id: 'curry', name: 'Coconut Fish Curry', icon: '🍛', level: 6, ing: { fish: 2, coconut: 1, potato: 1 }, time: 120, servings: 5, price: 50, xp: 6 },
    { id: 'cake', name: 'Choco Cake', icon: '🎂', level: 6, ing: { wheat: 2, egg: 2, cacao: 2 }, time: 150, servings: 6, price: 60, xp: 7 },
    { id: 'cocoa', name: 'Hot Cocoa', icon: '☕', level: 7, ing: { cacao: 1, milk: 2 }, time: 90, servings: 6, price: 40, xp: 5 },
    { id: 'waffles', name: 'Honey Waffles', icon: '🧇', level: 7, ing: { wheat: 2, egg: 1, honey: 1 }, time: 120, servings: 5, price: 55, xp: 6 },
    { id: 'pie', name: 'Pumpkin Pie', icon: '🥧', level: 8, ing: { pumpkin: 2, wheat: 2, egg: 1 }, time: 150, servings: 6, price: 65, xp: 7 },
    { id: 'colada', name: 'Piña Colada', icon: '🍹', level: 9, ing: { pineapple: 2, coconut: 2 }, time: 120, servings: 6, price: 70, xp: 8 },
    { id: 'juice', name: 'Grape Juice', icon: '🧃', level: 10, ing: { grapes: 3 }, time: 90, servings: 6, price: 60, xp: 7 },
    { id: 'split', name: 'Banana Split', icon: '🍨', level: 11, ing: { banana: 2, milk: 1, strawberry: 1 }, time: 150, servings: 6, price: 80, xp: 9 },
    { id: 'papayaBowl', name: 'Sunrise Papaya Bowl', icon: '🍈', level: 11, ing: { papaya: 2, banana: 1, honey: 1 }, time: 150, servings: 6, price: 88, xp: 10 },
    { id: 'dragonShake', name: 'Dragon Fruit Cooler', icon: '🥤', level: 12, ing: { dragonfruit: 2, milk: 1, strawberry: 1 }, time: 180, servings: 6, price: 105, xp: 11 },
    { id: 'limePie', name: 'Island Lime Pie', icon: '🥧', level: 13, ing: { lime: 3, wheat: 2, egg: 1 }, time: 210, servings: 6, price: 118, xp: 12 },
    { id: 'passionTart', name: 'Passion Fruit Tart', icon: '🍰', level: 14, ing: { passionfruit: 2, wheat: 2, egg: 1 }, time: 240, servings: 6, price: 135, xp: 14 },
    { id: 'watermelonCooler', name: 'Watermelon Cooler', icon: '🍉', level: 15, ing: { watermelon: 3, lime: 1 }, time: 210, servings: 6, price: 148, xp: 15 },
    { id: 'taroPudding', name: 'Coconut Taro Pudding', icon: '🍮', level: 16, ing: { taro: 2, coconut: 1, milk: 1 }, time: 270, servings: 6, price: 168, xp: 17 },
    { id: 'vanillaCake', name: 'Vanilla Orchid Cake', icon: '🧁', level: 17, ing: { vanilla: 2, wheat: 2, egg: 1, milk: 1 }, time: 300, servings: 6, price: 190, xp: 19 },
  ];
  D.maxStoves = 5;
  D.stoveCost = [0, 150, 600, 1500, 3500];
  D.maxTables = 6;
  D.tableCost = [0, 0, 120, 350, 900, 2000]; // start with 2 tables
  D.waiter = { level: 5, cost: 800 };

  // ---------- AQUARIUM ----------
  // coin = coins dropped by an adult, interval = seconds between coins
  D.fish = [
    { id: 'guppy', name: 'Blue Guppy', icon: '🐟', level: 4, cost: 60, coin: 3, interval: 30 },
    { id: 'clown', name: 'Clownfish', icon: '🐠', level: 4, cost: 120, coin: 5, interval: 35 },
    { id: 'puffer', name: 'Pufferfish', icon: '🐡', level: 5, cost: 220, coin: 8, interval: 40 },
    { id: 'crab', name: 'Red Crab', icon: '🦀', level: 6, cost: 300, coin: 10, interval: 45, bottom: true },
    { id: 'turtle', name: 'Sea Turtle', icon: '🐢', level: 7, cost: 450, coin: 14, interval: 50 },
    { id: 'octopus', name: 'Octopus', icon: '🐙', level: 8, cost: 600, coin: 18, interval: 55 },
    { id: 'lobster', name: 'Lobster', icon: '🦞', level: 8, cost: 700, coin: 20, interval: 55, bottom: true },
    { id: 'squid', name: 'Squid', icon: '🦑', level: 9, cost: 850, coin: 22, interval: 60 },
    { id: 'dolphin', name: 'Mini Dolphin', icon: '🐬', level: 10, cost: 1200, coin: 30, interval: 60 },
    { id: 'shark', name: 'Reef Shark', icon: '🦈', level: 11, cost: 1800, coin: 40, interval: 70 },
    { id: 'whale', name: 'Baby Whale', icon: '🐳', level: 12, cost: 3000, coin: 60, interval: 80 },
    { id: 'seahorse', name: 'Golden Seahorse', icon: '🐠', level: 13, cost: 3600, coin: 72, interval: 85 },
    { id: 'mandarin', name: 'Mandarinfish', icon: '🐠', level: 14, cost: 4200, coin: 82, interval: 90 },
    { id: 'manta', name: 'Reef Manta', icon: '🐟', level: 16, cost: 5600, coin: 105, interval: 100 },
  ];
  D.decor = [
    { id: 'seaweed', name: 'Seaweed', icon: '🌿', level: 4, cost: 50, bonus: 2 },
    { id: 'shell', name: 'Giant Shell', icon: '🐚', level: 4, cost: 90, bonus: 3 },
    { id: 'shroom', name: 'Coral Shroom', icon: '🍄', level: 5, cost: 150, bonus: 4 },
    { id: 'anchor', name: 'Old Anchor', icon: '⚓', level: 6, cost: 250, bonus: 5 },
    { id: 'chest', name: 'Treasure Chest', icon: '🧰', level: 7, cost: 400, bonus: 6 },
    { id: 'statue', name: 'Stone Head', icon: '🗿', level: 8, cost: 600, bonus: 8 },
    { id: 'castle', name: 'Sand Castle', icon: '🏰', level: 9, cost: 900, bonus: 10 },
    { id: 'gem', name: 'Crystal', icon: '💎', level: 10, cost: 1500, bonus: 12 },
    { id: 'mangroveRoot', name: 'Mangrove Roots', icon: '🪵', level: 13, cost: 1800, bonus: 15 },
    { id: 'lotusLantern', name: 'Lotus Lantern', icon: '🏮', level: 15, cost: 2400, bonus: 18 },
  ];
  D.islandDecor = [
    {id:'flowerbed',name:'Tropical Flower Bed',icon:'🌺',level:1,cost:45,size:23},
    {id:'gardenLamp',name:'Garden Lantern',icon:'🏮',level:2,cost:90,size:24},
    {id:'bench',name:'Wooden Garden Bench',icon:'🪑',level:2,cost:125,size:25},
    {id:'stoneFountain',name:'Stone Fountain',icon:'⛲',level:4,cost:320,size:30},
    {id:'hibiscus',name:'Hibiscus Shrub',icon:'🌺',level:3,cost:85,size:24},
    {id:'pottedPalm',name:'Potted Palm',icon:'🪴',level:3,cost:110,size:25},
    {id:'swing',name:'Hammock',icon:'🛏️',level:5,cost:260,size:28},
    {id:'gardenArch',name:'Flower Garden Arch',icon:'🌿',level:6,cost:380,size:30},
    {id:'rockGarden',name:'Rock Garden',icon:'🪨',level:4,cost:180,size:24},
    {id:'gazebo',name:'Island Gazebo',icon:'🏡',level:8,cost:750,size:34},
    {id:'birdBath',name:'Bird Bath',icon:'🕊️',level:5,cost:230,size:24},
    {id:'bougainvillea',name:'Bougainvillea',icon:'🌸',level:4,cost:145,size:24},
    {id:'frangipaniTree',name:'Frangipani Tree',icon:'🌳',level:3,cost:210,size:34},
    {id:'hibiscusTree',name:'Hibiscus Blossom Tree',icon:'🌺',level:5,cost:285,size:36},
    {id:'floweringBush',name:'Flowering Garden Shrub',icon:'🌼',level:2,cost:95,size:25},
    {id:'wildGrass',name:'Wild Meadow Grass',icon:'🌾',level:1,cost:55,size:23},
    {id:'stoneBench',name:'Curved Stone Bench',icon:'🪑',level:4,cost:190,size:27}
  ];
  D.tankCap = [5, 8, 12, 16, 20];
  D.tankCost = [0, 500, 1500, 4000, 9000];
  D.hungryAfter = 90; // seconds after feeding a fish gets hungry
  D.fedWindow = 300; // fish only make coins if fed within this many seconds

  // ---------- PEOPLE ----------
  D.villagers = {
    chief: { name:'Chief Malaya', gender:'male', icon:'👴', skin:'#75452f', shirt:'#27734c', trim:'#e9c77b', hair:'#d6d0c4', outfit:'vest', outfitColor:'#b47a32', hairStyle:'bald', faceShape:'square', eyeStyle:'droopy', headWidth:1.08, headHeight:.98, build:'broad', glasses:true, glassesColor:'#72543b', feather:true, shoes:'#493d31', personality:'wise', pose:'hip', browColor:'#d6d0c4', badge:'#f4d17b' },
    lola: { name:'Lola Rosa', gender:'female', icon:'👵', skin:'#b8794d', shirt:'#e96b4b', trim:'#ffe1ad', hair:'#c9c5bc', outfit:'dress', outfitColor:'#e96b4b', hairStyle:'bun', faceShape:'soft', eyeStyle:'smile', headWidth:1.10, headHeight:1.02, build:'elder', necklace:'#f5d27a', earrings:'#eac66c', hairAccessory:'#e7a2a0', pattern:'flowers', personality:'nurturing', apron:true, shoes:'#874b42' },
    tomas: { name:'Tomas the Fisherman', gender:'male', icon:'🧔', skin:'#4f2c23', shirt:'#147d91', trim:'#f2d59b', hair:'#171717', outfit:'sailor', outfitColor:'#147d91', hairStyle:'shortCurly', faceShape:'broad', eyeStyle:'narrow', headWidth:1.12, headHeight:.96, build:'broad', beard:true, bandana:'#e0a64e', personality:'adventurous', hat:true, hatColor:'#b77b43', shoes:'#65452f' },
    kiko: { name:'Little Kiko', gender:'male', icon:'👦', skin:'#e0ae7d', shirt:'#f4bd37', trim:'#fff0b5', hair:'#211713', outfit:'overalls', outfitColor:'#2774c7', hairStyle:'messy', faceShape:'round', eyeStyle:'round', headWidth:1.03, headHeight:1.02, build:'kid', freckles:true, personality:'mischievous', hairAccessory:'#f4bd37', shoes:'#e66d43' },
    amara: { name:'Amara', gender:'female', icon:'👩🏿', skin:'#593323', shirt:'#8b5cf6', trim:'#e8d5ff', hair:'#17110f', outfit:'jacket', outfitColor:'#7142c4', hairStyle:'braids', faceShape:'oval', eyeStyle:'cat', headWidth:.98, headHeight:1.04, build:'slim', necklace:'#f5c96a', earrings:'#f5c96a', freckles:true, personality:'creative', pose:'hip', hairAccessory:'#f5c96a', badge:'#f5c96a', shoes:'#4a315f' },
    mei: { name:'Mei', gender:'female', icon:'👩🏻', skin:'#f0c49b', shirt:'#e88ba8', trim:'#fff0d8', hair:'#211714', outfit:'kimono', outfitColor:'#e88ba8', hairStyle:'longWavy', faceShape:'soft', eyeStyle:'monolid', headWidth:1.04, headHeight:1.02, build:'slim', earrings:'#e6b75c', hairAccessory:'#d8a94e', pattern:'flowers', personality:'thoughtful', glasses:true, glassesColor:'#5a4050', shoes:'#7a526b' },
  };

  // ---------- QUESTS ----------
  // goal types: harvest / collect / cook / serve / feed / buyFish / buy / level / fishcoins / sell
  D.quests = [
    { id: 'q1', giver: 'chief', level: 1, title: 'A Fresh Start', text: 'The old farm is overgrown, but the soil is good! Tap an empty plot to plant Wheat, then tap it again when it\'s ready.', goals: [{ t: 'harvest', id: 'wheat', n: 6 }], reward: { coins: 50, xp: 18 } },
    { id: 'q2', giver: 'chief', level: 1, title: 'Root of the Problem', text: 'Carrots grow well in our sandy soil. Plant some!', goals: [{ t: 'harvest', id: 'carrot', n: 6 }], reward: { coins: 65, xp: 22 } },
    { id: 'q3', giver: 'kiko', level: 1, title: 'More Land!', text: 'There\'s bushes everywhere! Tap a bushy plot to clear it for farming.', goals: [{ t: 'buy', id: 'plot', n: 1 }], reward: { coins: 75, xp: 20, gems: 2 } },
    { id: 'q4', giver: 'lola', level: 2, title: 'The Beach Café', text: 'My old café has been closed since the last storm. Help me fix it up? Open the Café tab!', goals: [{ t: 'buy', id: 'cafe', n: 1 }], reward: { coins: 60, xp: 15 } },
    { id: 'q5', giver: 'lola', level: 2, title: 'Fresh Bread', text: 'Every café needs bread! Tap a stove and bake some.', goals: [{ t: 'cook', id: 'bread', n: 2 }], reward: { coins: 50, xp: 15 } },
    { id: 'q6', giver: 'lola', level: 2, title: 'First Customers', text: 'Villagers are hungry! Tap a customer to serve them food from the counter.', goals: [{ t: 'serve', n: 5 }], reward: { coins: 80, xp: 20, gems: 3 } },
    { id: 'q7', giver: 'chief', level: 2, title: 'Clucky Friends', text: 'Chickens give eggs! Build a Chicken Coop on the farm and feed them wheat.', goals: [{ t: 'buy', id: 'coop', n: 1 }, { t: 'collect', id: 'egg', n: 4 }], reward: { coins: 80, xp: 20 } },
    { id: 'q8', giver: 'lola', level: 3, title: 'Omelette Rush', text: 'Eggs and tomatoes make a fine omelette!', goals: [{ t: 'cook', id: 'omelette', n: 2 }], reward: { coins: 90, xp: 25 } },
    { id: 'q9', giver: 'tomas', level: 3, title: 'Gone Fishing', text: 'Ahoy! Rebuild my old fishing dock and we\'ll have fresh fish every day.', goals: [{ t: 'buy', id: 'dock', n: 1 }, { t: 'collect', id: 'fish', n: 4 }], reward: { coins: 120, xp: 25 } },
    { id: 'q10', giver: 'lola', level: 3, title: 'Busy Kitchen', text: 'Two stoves are better than one!', goals: [{ t: 'buy', id: 'stove', n: 1 }, { t: 'serve', n: 15 }], reward: { coins: 150, xp: 30, gems: 3 } },
    { id: 'q11', giver: 'chief', level: 4, title: 'Moo!', text: 'A cow wandered over from the hills. Build a barn and feed her corn for milk.', goals: [{ t: 'buy', id: 'barn', n: 1 }, { t: 'collect', id: 'milk', n: 4 }], reward: { coins: 150, xp: 30 } },
    { id: 'q12', giver: 'tomas', level: 4, title: 'The Fish Pond', text: 'Tomas\' fish pond used to be full of beautiful fish. Let\'s restore it! Open the Fish Pond tab.', goals: [{ t: 'buy', id: 'aqua', n: 1 }], reward: { coins: 100, xp: 30, gems: 3 } },
    { id: 'q13', giver: 'tomas', level: 4, title: 'Fishy Friends', text: 'Buy some fish and feed them. Tap the water to drop food. Happy fish drop coins!', goals: [{ t: 'buyFish', n: 3 }, { t: 'feed', n: 10 }], reward: { coins: 150, xp: 35 } },
    { id: 'q14', giver: 'lola', level: 4, title: 'Taco Time', text: 'Fresh fish, tomato, corn... Fish Tacos!', goals: [{ t: 'cook', id: 'taco', n: 2 }, { t: 'cook', id: 'pancakes', n: 1 }], reward: { coins: 180, xp: 40 } },
    { id: 'q15', giver: 'kiko', level: 5, title: 'Pretty Tank', text: 'The fish look bored. Decorations make them happier (and richer)!', goals: [{ t: 'buy', id: 'decor', n: 2 }], reward: { coins: 150, xp: 40, gems: 3 } },
    { id: 'q16', giver: 'kiko', level: 5, title: 'Strawberry Fields', text: 'I love strawberries! Grow lots of them, please?', goals: [{ t: 'harvest', id: 'strawberry', n: 12 }], reward: { coins: 200, xp: 45 } },
    { id: 'q17', giver: 'lola', level: 5, title: 'Movie Night', text: 'The village is having movie night. We need popcorn and shakes!', goals: [{ t: 'cook', id: 'popcorn', n: 2 }, { t: 'cook', id: 'shake', n: 2 }], reward: { coins: 220, xp: 50 } },
    { id: 'q18', giver: 'chief', level: 5, title: 'Room for Everyone', text: 'More villagers want to eat at the café. Add a table!', goals: [{ t: 'buy', id: 'table', n: 1 }, { t: 'serve', n: 30 }], reward: { coins: 250, xp: 50, gems: 4 } },
    { id: 'q19', giver: 'tomas', level: 6, title: 'Coin Collector', text: 'Collect coins from your fish. A lively fish pond is a rich fish pond!', goals: [{ t: 'fishcoins', n: 150 }], reward: { coins: 200, xp: 55 } },
    { id: 'q20', giver: 'chief', level: 6, title: 'Buzzing', text: 'Bees make the sweetest honey. Build a hive!', goals: [{ t: 'buy', id: 'hive', n: 1 }, { t: 'collect', id: 'honey', n: 3 }], reward: { coins: 300, xp: 60, gems: 4 } },
    { id: 'q21', giver: 'lola', level: 6, title: 'Chocolate Dreams', text: 'Kiko\'s birthday is coming! Bake Choco Cakes.', goals: [{ t: 'cook', id: 'cake', n: 3 }], reward: { coins: 300, xp: 65 } },
    { id: 'q22', giver: 'lola', level: 7, title: 'Island Favorite', text: 'Word is spreading about our café. Keep those customers smiling!', goals: [{ t: 'serve', n: 80 }, { t: 'cook', id: 'waffles', n: 2 }], reward: { coins: 400, xp: 80, gems: 5 } },
    { id: 'q23', giver: 'kiko', level: 7, title: 'Bigger Tank', text: 'The fish need more room! Expand the fish pond.', goals: [{ t: 'buy', id: 'tank', n: 1 }], reward: { coins: 300, xp: 70 } },
    { id: 'q24', giver: 'chief', level: 8, title: 'Harvest Festival', text: 'The Harvest Festival needs pumpkin pies for everyone!', goals: [{ t: 'harvest', id: 'pumpkin', n: 10 }, { t: 'cook', id: 'pie', n: 2 }], reward: { coins: 500, xp: 100, gems: 5 } },
    { id: 'q25', giver: 'tomas', level: 9, title: 'Tropical Party', text: 'A beach party! Piña Coladas and a fish pond full of fish.', goals: [{ t: 'cook', id: 'colada', n: 3 }, { t: 'buyFish', n: 8 }], reward: { coins: 600, xp: 120 } },
    { id: 'q26', giver: 'tomas', level: 10, title: 'The Yacht', text: 'I found your yacht on the reef! With enough supplies we can repair it...', goals: [{ t: 'harvest', id: 'coconut', n: 30 }, { t: 'collect', id: 'fish', n: 20 }, { t: 'level', n: 10 }], reward: { coins: 1000, xp: 200, gems: 25 }, ending: true },
  ];

  // Random villager requests once the story quests run out (or in between)
  D.randomQuestTemplates = [
    (lv) => { const c = G.choice(D.crops.filter((x) => x.level <= lv)); const n = 6 + lv * 2; return { title: `${c.name} Delivery`, text: `Could you grow some ${c.name.toLowerCase()} for the village?`, goals: [{ t: 'harvest', id: c.id, n }], reward: { coins: n * c.sell + 20, xp: 10 + lv * 4 } }; },
    (lv) => { const d = G.choice(D.dishes.filter((x) => x.level <= lv)); if (!d) return null; return { title: `Craving ${d.name}`, text: `I just can't stop thinking about ${d.name}!`, goals: [{ t: 'cook', id: d.id, n: 2 }], reward: { coins: d.price * 3, xp: 12 + lv * 4 } }; },
    (lv) => (lv >= 2 ? { title: 'Lunch Rush', text: 'Big crowd coming to the café!', goals: [{ t: 'serve', n: 10 + lv * 2 }], reward: { coins: 60 + lv * 25, xp: 15 + lv * 5, gems: 1 } } : null),
    (lv) => (lv >= 4 ? { title: 'Fish Feast', text: 'Feed the fish pond residents, they look hungry!', goals: [{ t: 'feed', n: 15 }], reward: { coins: 80 + lv * 15, xp: 15 + lv * 4 } } : null),
  ];

  // Extra repeatable village commissions keep coins flowing between story milestones.
  D.randomQuestTemplates.push(
    (lv) => { const c=G.choice(D.crops.filter(x=>x.level<=lv)); const n=4+Math.min(8,Math.floor(lv/2)); return {title:`Market Stall: ${c.name}`,text:`The village market needs a fresh basket of ${c.name.toLowerCase()}. I'll pay a fair delivery bonus!`,goals:[{t:'sell',id:c.id,n}],reward:{coins:Math.round(n*c.sell*1.9+24+lv*9),xp:12+lv*4}}; },
    (lv) => ({title:'Watering Round',text:'The island sun is fierce today. Give growing crops a little water and help them along!',goals:[{t:'water',n:Math.max(3,Math.min(8,lv+2))}],reward:{coins:55+lv*18,xp:12+lv*3}}),
    (lv) => { const p=G.choice(D.producers.filter(x=>x.level<=lv)); return {title:`${p.name} Supply Run`,text:`The village needs ${p.name.toLowerCase()} goods. Collect a fresh batch for us!`,goals:[{t:'collect',id:p.product,n:Math.max(2,Math.min(6,lv))}],reward:{coins:65+lv*22,xp:14+lv*4}}; },
    (lv) => (lv>=3?{title:'A Fisherman’s Favor',text:'Tomas needs fresh fish for his market stall. Bring in a few catches!',goals:[{t:'collect',id:'fish',n:3+Math.floor(lv/2)}],reward:{coins:125+lv*25,xp:22+lv*5}}:null),
    (lv) => ({title:'Quick Market Turnover',text:'The market is short on supplies. Sell a small basket of anything you have in storage.',goals:[{t:'sell',n:Math.max(3,Math.min(8,lv+3))}],reward:{coins:85+lv*24,xp:18+lv*4}}),
    (lv) => ({title:'A Little Island Care',text:'Keep the garden healthy. Water a few growing crops and the harvest will thank you.',goals:[{t:'water',n:Math.max(2,Math.min(6,lv+1))}],reward:{coins:75+lv*20,xp:16+lv*4}}),
    (lv) => (lv>=2?{title:'Happy Tables',text:'Lola has a little crowd waiting. Serve a few guests and keep the café lively!',goals:[{t:'serve',n:6+lv*2}],reward:{coins:90+lv*26,xp:20+lv*5}}:null),
    (lv) => (lv>=3?{title:'Dockside Delivery',text:'Tomas is buying the island catch today. Bring fresh fish to the market.',goals:[{t:'collect',id:'fish',n:2+Math.min(8,lv)}],reward:{coins:110+lv*28,xp:22+lv*5}}:null)
  );

  // lookup helpers
  D.item = (id) =>
    D.crops.find((x) => x.id === id) || D.products.find((x) => x.id === id) || D.dishes.find((x) => x.id === id) || { id, name: id, icon: '❓', sell: 1 };
  D.crop = (id) => D.crops.find((x) => x.id === id);
  D.dish = (id) => D.dishes.find((x) => x.id === id);
  D.prod = (id) => D.producers.find((x) => x.id === id);
  D.fishType = (id) => D.fish.find((x) => x.id === id);
  D.decorType = (id) => D.decor.find((x) => x.id === id);
})();
