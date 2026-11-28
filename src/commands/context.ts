import type { GitClient } from '../git/GitClient';
import type { ReviewModel } from '../model/ReviewModel';
import type { Navigator } from '../navigation/Navigator';
import type { ReviewCommentController } from '../providers/ReviewCommentController';
import type { LayerStore } from '../store/LayerStore';
import type { ReviewedFilter } from '../views/ReviewedFilter';

export interface CommandContext {
  model: ReviewModel;
  store: LayerStore;
  git: GitClient;
  navigator: Navigator;
  reviewComments: ReviewCommentController;
  reviewedFilter: ReviewedFilter;
}
