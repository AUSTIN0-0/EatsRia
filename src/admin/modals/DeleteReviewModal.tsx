import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function DeleteReviewModal({ d }: { d: AdminCtx }) {
  const { deleteAdminReview, deleteReviewTarget, setDeleteReviewTarget } = d

  return (
    <>
      {deleteReviewTarget && (
        <div className="overlay">
          <div className="confirmation-modal">
            <span>
              <Icon name="star" />
            </span>
            <h2>Delete this review?</h2>
            <p>This action permanently removes the customer review.</p>
            <div>
              <Button onClick={() => void deleteAdminReview(deleteReviewTarget)}>
                Delete Review
              </Button>
              <Button variant="secondary" onClick={() => setDeleteReviewTarget(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
