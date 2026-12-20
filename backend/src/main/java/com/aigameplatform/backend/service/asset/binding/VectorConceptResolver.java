package com.aigameplatform.backend.service.asset.binding;

import com.aigameplatform.backend.service.asset.concept.Concept;
import com.aigameplatform.backend.service.asset.concept.ConceptGraph;
import com.aigameplatform.backend.service.asset.vector.ConceptVectorIndex;
import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Bước 3 của chuỗi tìm hình: khi tra nhãn và đồ thị đều không ra (chữ khác từ, cùng nghĩa: "bé đang ăn kem ốc quế"),
 * tìm khái niệm gần nghĩa nhất bằng vector. Quy ước chung của chuỗi: không đoán khi mơ hồ, nên chỉ nhận khi đủ giống
 * ({@code min-similarity}) và hơn khái niệm thứ hai đủ xa ({@code margin}); không thì nhường.
 */
@Component
@Order(30)
@ConditionalOnProperty(name = "app.assets.vector.enabled", havingValue = "true")
public class VectorConceptResolver implements AssetResolver {

    static final String ROUTE = "vector";

    private final ConceptVectorIndex index;
    private final ConceptGraph graph;
    private final GameAssetCatalog catalog;
    private final double minSimilarity;
    private final double margin;

    public VectorConceptResolver(ConceptVectorIndex index, ConceptGraph graph, GameAssetCatalog catalog,
                                 @Value("${app.assets.vector.min-similarity:0.9}") double minSimilarity,
                                 @Value("${app.assets.vector.margin:0.03}") double margin) {
        this.index = index;
        this.graph = graph;
        this.catalog = catalog;
        this.minSimilarity = minSimilarity;
        this.margin = margin;
    }

    @Override
    public Optional<AssetDecision> resolve(CellContext cell) {
        List<ConceptVectorIndex.Scored> top = index.nearest(cell.query(), 2);
        if (top.isEmpty()) return Optional.empty();
        ConceptVectorIndex.Scored best = top.getFirst();
        if (best.similarity() < minSimilarity) return Optional.empty();
        if (top.size() > 1 && best.similarity() - top.get(1).similarity() < margin) return Optional.empty();

        Optional<Concept> concept = graph.find(best.conceptId()).filter(c -> !c.assets().isEmpty());
        if (concept.isEmpty()) return Optional.empty();
        int score = (int) Math.round(best.similarity() * 100);
        List<AssetCandidate> candidates = concept.get().assets().stream().map(id -> catalog.find(id)).filter(java.util.Objects::nonNull)
                .map(entry -> new AssetCandidate(entry.id(), entry.label(), entry.family(), score, concept.get().id())).toList();
        if (candidates.isEmpty()) return Optional.empty();
        String route = cell.usesSiblingText() ? ROUTE + "+text" : ROUTE;
        String reason = "khái niệm " + concept.get().labelVi() + " (" + concept.get().id() + ") gần nghĩa, độ giống " + score + "%";
        return Optional.of(new AssetDecision(cell.path(), candidates.getFirst().assetId(), score, route, reason, candidates));
    }
}
