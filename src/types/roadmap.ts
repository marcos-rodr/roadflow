export type Classification =
  | 'Recomendado'
  | 'Alternativa'
  | 'Ordem Livre'
  | 'Tópico Geral';

export type ResourceType =
  | 'Course'
  | 'Courses'
  | 'Book'
  | 'eBook'
  | 'Article'
  | 'Paper'
  | 'Tutorial'
  | 'Tutorial + Challenges'
  | 'Challenges'
  | 'Repository'
  | 'OpenSource';

export interface RoadmapTopic {
  id: string;
  title: string;
  subtopics?: string[];
  classification: Classification;
  resourceType?: ResourceType;
  description?: string;
}

export interface RoadmapBlock {
  id: string;
  title: string;
  tableRef?: string;
  stageId: string;
  note?: string;
  topics: RoadmapTopic[];
}

export interface RoadmapStage {
  id: string;
  order: number;
  title: string;
  highlight?: boolean;
}

export interface RoadmapTrack {
  id: string;
  slug: string;
  name: string;
  shortTag: string;
  description: string;
  color: string;
  notes?: string[];
  recommendations?: { label: string; value: string }[];
  stages: RoadmapStage[];
  blocks: RoadmapBlock[];
  isCustom?: boolean;
}

export interface RoadmapsData {
  version: string;
  source: string;
  tracks: RoadmapTrack[];
}
