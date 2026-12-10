package com.aigameplatform.backend.repository;

import com.aigameplatform.backend.entity.KpiEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface KpiEventRepository extends JpaRepository<KpiEvent, String> {
}
