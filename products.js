const PRODUCTS = [
  {
    "id": "calligraphy-vessel",
    "name": "Calligraphy Vessel",
    "type": "Vessel · One of a kind",
    "price": 1500,
    "images": [
      "h01.jpg"
    ],
    "description": "Thrown in stoneware and painted with gestural iron-oxide marks before reduction firing. The marks draw from scripts seen in dreams — each one unrepeatable. Cone 10 reduction.",
    "dimensions": "H: 22cm  ·  W: 18cm",
    "material": "Stoneware, iron oxide slip, reduction fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "striped-sculptural-form",
    "name": "Striped Sculptural Form",
    "type": "Sculpture · One of a kind",
    "price": 1800,
    "images": [
      "h02.jpg",
      "h03.jpg"
    ],
    "description": "A hand-built sculptural vessel fired in a wood kiln. The striped surface is the result of layered slip application and natural flame markings — no two fires produce the same result.",
    "dimensions": "H: 18cm  ·  W: 24cm",
    "material": "Stoneware, natural ash glaze, wood fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "ring-vessel-i",
    "name": "Ring Vessel I",
    "type": "Vessel · One of a kind",
    "price": 1600,
    "images": [
      "h04.jpg",
      "h05.jpg"
    ],
    "description": "A torus-form vessel thrown and altered on the wheel. The orange-flashed interior contrasts with the dark iron exterior — a dialogue between inside and outside.",
    "dimensions": "H: 12cm  ·  W: 26cm",
    "material": "Stoneware, shino glaze, reduction fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "red-ochre-cup",
    "name": "Red Ochre Cup",
    "type": "Functional ware · One of a kind",
    "price": 900,
    "images": [
      "h06.jpg",
      "h07.jpg"
    ],
    "description": "A generous cup for daily ritual. The body is painted in iron-oxide washes before firing, leaving dark brush marks that shift from red to black across the form.",
    "dimensions": "H: 10cm  ·  W: 9cm  ·  300ml",
    "material": "Stoneware, iron oxide, reduction fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "ash-bowl",
    "name": "Ash Bowl",
    "type": "Functional ware · One of a kind",
    "price": 1200,
    "images": [
      "h08.jpg",
      "h09.jpg"
    ],
    "description": "A wide shallow bowl fired with natural ash glaze. The interior pools of amber and charcoal are formed entirely by the kiln atmosphere — impossible to predict, impossible to repeat.",
    "dimensions": "H: 7cm  ·  W: 28cm",
    "material": "Stoneware, natural ash glaze, wood fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "matte-cylinder",
    "name": "Matte Cylinder",
    "type": "Vessel · One of a kind",
    "price": 800,
    "images": [
      "h10.jpg"
    ],
    "description": "A clean cylindrical vessel with a speckled matte black surface. Minimal form, maximum presence. Holds flowers, pencils, or nothing at all.",
    "dimensions": "H: 16cm  ·  W: 10cm",
    "material": "Stoneware, matte iron glaze, electric fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "ring-vessel-ii",
    "name": "Ring Vessel II",
    "type": "Sculpture · One of a kind",
    "price": 2000,
    "images": [
      "h11.jpg"
    ],
    "description": "A heavily textured ring form — the exterior surface carved with deep vertical grooves, the interior lined in copper-red. A rare combination of brutalist exterior and refined interior.",
    "dimensions": "H: 11cm  ·  W: 22cm",
    "material": "Stoneware, copper glaze interior, reduction fired",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "terracotta-pitcher",
    "name": "Terracotta Pitcher",
    "type": "Functional ware · One of a kind",
    "price": 1100,
    "images": [
      "h12.jpg"
    ],
    "description": "A hand-thrown pitcher in terracotta with a bold pulled handle. The surface carries the natural marks of throwing and burnishing — warm, tactile, domestic.",
    "dimensions": "H: 20cm  ·  W: 14cm  ·  1L",
    "material": "Terracotta, unglazed, burnished",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-i",
    "name": "Mushroom I",
    "type": "Sculpture · One of a kind",
    "price": null,
    "images": [
      "shop/mushroom-1.jpg"
    ],
    "description": "A thrown mushroom form with a separate cap, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-pair-i",
    "name": "Mushroom Pair I",
    "type": "Sculpture · Set of two",
    "price": null,
    "images": [
      "shop/mushroom-2.jpg"
    ],
    "description": "Two mushroom forms made to sit together, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-ii",
    "name": "Mushroom II",
    "type": "Sculpture · One of a kind",
    "price": null,
    "images": [
      "shop/mushroom-3.jpg"
    ],
    "description": "A pale mushroom form under a dark cap, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-iii",
    "name": "Mushroom III",
    "type": "Sculpture · One of a kind",
    "price": null,
    "images": [
      "shop/mushroom-4.jpg"
    ],
    "description": "A mushroom form with an opening in its stem, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-iv",
    "name": "Mushroom IV",
    "type": "Sculpture · One of a kind",
    "price": null,
    "images": [
      "shop/mushroom-5.jpg"
    ],
    "description": "A two-toned mushroom form with a broad red cap, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-pair-ii",
    "name": "Mushroom Pair II",
    "type": "Sculpture · Set of two",
    "price": null,
    "images": [
      "shop/mushroom-6.jpg"
    ],
    "description": "Two small mushroom forms made to sit together, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-v",
    "name": "Mushroom V",
    "type": "Sculpture · One of a kind",
    "price": null,
    "images": [
      "shop/mushroom-7.jpg"
    ],
    "description": "A pale mushroom form with a golden cap, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  },
  {
    "id": "mushroom-vi",
    "name": "Mushroom VI",
    "type": "Sculpture · One of a kind",
    "price": null,
    "images": [
      "shop/mushroom-8.jpg"
    ],
    "description": "A dark mushroom form with a bright red cap, from the mushroom series.",
    "dimensions": "",
    "material": "Ceramic",
    "status": "available",
    "buy_url": ""
  }
];
