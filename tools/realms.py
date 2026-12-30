"""Land, water or air for every animal. AnAge does not record this, so it is set here by one rule:
air = grown animals that can fly; water = finds most of its food in water; land = everything else.
Whole groups first, then single species that differ from their group."""
WATER_CLASS = {"Teleostei", "Chondrichthyes", "Chondrostei", "Holostei", "Coelacanthi", "Cephalaspidomorphi", "Dipnoi"}
WATER_ORDER = {"Cetacea", "Sirenia", "Sphenisciformes", "Crocodilia"}
WATER_FAMILY = {"Phocidae", "Otariidae", "Odobenidae",
                "Acrochordidae", "Homalopsidae", "Carettochelyidae", "Chelidae", "Cheloniidae", "Chelydridae", "Dermatemydidae", "Dermochelyidae", "Emydidae", "Geoemydidae",
                "Kinosternidae", "Pelomedusidae", "Platysternidae", "Podocnemididae", "Trionychidae",
                "Pipidae", "Amphiumidae", "Cryptobranchidae", "Proteidae", "Sirenidae", "Typhlonectidae", "Bombinatoridae"}
WATER_GENUS = {"Aonyx", "Enhydra", "Hydrictis", "Lontra", "Lutra", "Lutrogale", "Pteronura", "Cynogale", "Chironectes", "Ornithorhynchus", "Ondatra", "Myocastor", "Hydromys", "Colomys",
               "Neomys", "Galemys", "Amblyrhynchus", "Eunectes", "Nerodia", "Regina", "Farancia", "Hydrodynastes",
               "Calotriton", "Cynops", "Notophthalmus", "Pachytriton", "Paramesotriton", "Pleurodeles", "Triturus", "Lissotriton", "Ichthyosaura"}
WATER = {"Sorex palustris", "Neovison vison", "Mustela lutreola", "Agkistrodon piscivorus", "Varanus mertensi", "Ambystoma mexicanum", "Thamnophis couchii",
         "Lithobates catesbeianus", "Lithobates septentrionalis"}
LAND = {"Terrapene carolina", "Terrapene nelsoni", "Terrapene ornata", "Glyptemys insculpta", "Cuora flavomarginata", "Heosemys spinosa",
        "Rhinoclemmys areolata", "Rhinoclemmys pulcherrima", "Rhinoclemmys rubida", "Strigops habroptila", "Strigops habroptilus", "Porphyrio hochstetteri"}
FLIGHTLESS = {"Struthioniformes", "Rheiformes", "Casuariiformes", "Apterygiformes"}

# Animals without backbones, by common name.
SMALL_AIR = """Western honey bee;Buff-tailed bumblebee;Common wasp;European hornet;Asian giant hornet;Monarch butterfly;Painted lady;Red admiral;Cabbage white;Atlas moth;Luna moth;Death's-head hawkmoth;
House fly;Common fruit fly;Yellow fever mosquito;Bluebottle fly;Tsetse fly;European crane fly;Green drake mayfly;Emperor dragonfly;Blue-tailed damselfly;Common green lacewing;European antlion;17-year periodical cicada;
Desert locust;European stag beetle;Hercules beetle;Goliath beetle;European rhinoceros beetle;Seven-spot ladybird;Common dor beetle;Colorado potato beetle;Golden buprestid;Titan beetle""".replace("\n", "").split(";")
SMALL_LAND_CLASS = {"Arachnida", "Chilopoda", "Diplopoda", "Insecta"}
SMALL_LAND = {"Common pill woodlouse", "Coconut crab", "Caribbean hermit crab", "Garden snail", "Giant African snail", "Leopard slug", "Common earthworm", "Giant Gippsland earthworm", "Roundworm C. elegans", "Tardigrade"}
SMALL_WATER = {"Common pond skater", "Giant water bug"}


def realm(name, sci, cls, order, family):
    if cls[0] == "x":
        if name in SMALL_AIR:
            return "a"
        return "l" if name in SMALL_LAND or (cls[1:] in SMALL_LAND_CLASS and name not in SMALL_WATER) else "w"
    if sci in LAND:
        return "l"
    if cls in WATER_CLASS or order in WATER_ORDER or family in WATER_FAMILY or sci.split()[0] in WATER_GENUS or sci in WATER:
        return "w"
    if cls == "Aves":
        return "l" if order in FLIGHTLESS else "a"
    return "a" if order == "Chiroptera" else "l"
