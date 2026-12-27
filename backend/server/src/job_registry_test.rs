//! Testes de `job_registry.rs`.

use super::*;

#[test]
fn cancel_reaches_token() {
    let jobs = JobRegistry::default();
    let id = Uuid::new_v4();
    let t = jobs.start(id);
    assert!(jobs.cancel(id));
    assert!(t.is_cancelled());
    jobs.finish(id);
    assert!(!jobs.cancel(id));
}

#[test]
fn shutdown_cancels_everything() {
    let jobs = JobRegistry::default();
    let tokens = [Uuid::new_v4(), Uuid::new_v4()].map(|id| jobs.start(id));
    jobs.cancel_all();
    assert!(tokens.iter().all(CancelToken::is_cancelled));
}
