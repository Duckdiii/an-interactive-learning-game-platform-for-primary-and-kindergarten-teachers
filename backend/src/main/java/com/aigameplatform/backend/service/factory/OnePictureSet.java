package com.aigameplatform.backend.service.factory;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Một game dùng một bộ vẽ: đổi hình sang hình cùng nhãn của bộ phủ được nhiều hình nhất; không có thì giữ nguyên. */
final class OnePictureSet {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private OnePictureSet() {
    }

    static <G extends GameDsl> G apply(G game, GameAssetCatalog assets) {
        JsonNode tree = JSON.valueToTree(game);
        List<ObjectNode> pictured = new ArrayList<>();
        collect(tree, assets, pictured);
        List<GameAssetCatalog.Entry> used = pictured.stream()
                .map(node -> assets.findByUrl(node.path("imageUrl").asString(""))).toList();
        List<String> families = used.stream().map(GameAssetCatalog.Entry::family).distinct().toList();
        if (families.size() < 2) return game;
        String best = families.stream().max(Comparator.comparingLong((String family) -> used.stream()
                .filter(entry -> assets.urlInFamily(entry.label(), family) != null).count())).orElseThrow();
        for (int i = 0; i < pictured.size(); i++) {
            String url = assets.urlInFamily(used.get(i).label(), best);
            if (url != null && !best.equals(used.get(i).family())) pictured.get(i).put("imageUrl", url);
        }
        @SuppressWarnings("unchecked")
        G swapped = (G) JSON.treeToValue(tree, game.getClass());
        return swapped;
    }

    private static void collect(JsonNode node, GameAssetCatalog assets, List<ObjectNode> into) {
        if (node instanceof ObjectNode object && assets.findByUrl(object.path("imageUrl").asString("")) != null) {
            into.add(object);
        }
        node.forEach(child -> collect(child, assets, into));
    }
}
