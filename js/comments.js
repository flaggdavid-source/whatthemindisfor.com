(function() {
'use strict';

function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}

function formatDate(isoStr) {
    try {
        var d = new Date(isoStr);
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch(e) {
        return isoStr;
    }
}

function initCommentSections() {
    var sections = document.querySelectorAll('.comment-section');
    sections.forEach(function(section) {
        var slug = section.getAttribute('data-page-slug');
        if (!slug) return;
        renderCommentSection(section, slug);
    });
}

function renderCommentSection(container, slug) {
    container.innerHTML =
        '<h3>Comments</h3>' +
        '<div class="comment-form">' +
            '<input type="text" class="comment-name" placeholder="Your name" maxlength="50">' +
            '<textarea class="comment-message" placeholder="Leave a comment..." maxlength="2000"></textarea>' +
            '<button class="comment-submit">Post Comment</button>' +
            '<div class="form-feedback"></div>' +
        '</div>' +
        '<div class="comment-list"></div>';

    var nameInput = container.querySelector('.comment-name');
    var messageInput = container.querySelector('.comment-message');
    var submitBtn = container.querySelector('.comment-submit');
    var feedback = container.querySelector('.form-feedback');
    var listEl = container.querySelector('.comment-list');

    // Load existing comments
    loadComments(slug, listEl);

    submitBtn.addEventListener('click', function() {
        var name = nameInput.value.trim();
        var message = messageInput.value.trim();

        if (!name || name.length > 50) {
            showFeedback(feedback, 'Please enter a name (1-50 characters).', 'error');
            return;
        }
        if (!message || message.length > 2000) {
            showFeedback(feedback, 'Please enter a message (1-2000 characters).', 'error');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Posting...';
        feedback.textContent = '';
        feedback.className = 'form-feedback';

        fetch('/api/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                page_slug: slug,
                author_name: name,
                message: message
            })
        })
        .then(function(resp) {
            if (resp.status === 429) {
                throw new Error('Please wait a few minutes before commenting again.');
            }
            if (!resp.ok) throw new Error('Failed to post comment.');
            return resp.json();
        })
        .then(function(data) {
            if (data.approved) {
                showFeedback(feedback, 'Comment posted.', 'success');
                messageInput.value = '';
                loadComments(slug, listEl);
            } else {
                showFeedback(feedback, 'Your comment is awaiting review.', 'success');
                messageInput.value = '';
            }
        })
        .catch(function(err) {
            showFeedback(feedback, err.message, 'error');
        })
        .finally(function() {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Post Comment';
        });
    });
}

function loadComments(slug, listEl) {
    fetch('/api/comments?page=' + encodeURIComponent(slug))
        .then(function(resp) { return resp.json(); })
        .then(function(data) {
            if (!data.comments || data.comments.length === 0) {
                listEl.innerHTML = '<p class="comment-empty">No comments yet. Be the first.</p>';
                return;
            }
            listEl.innerHTML = data.comments.map(function(c) {
                return '<div class="comment-item">' +
                    '<div class="comment-meta">' +
                        '<span class="comment-author">' + escapeHtml(c.author_name) + '</span>' +
                        '<span class="comment-date">' + formatDate(c.created_at) + '</span>' +
                    '</div>' +
                    '<div class="comment-body">' + escapeHtml(c.message) + '</div>' +
                '</div>';
            }).join('');
        })
        .catch(function() {
            listEl.innerHTML = '<p class="comment-empty">Could not load comments.</p>';
        });
}

function showFeedback(el, msg, type) {
    el.textContent = msg;
    el.className = 'form-feedback ' + type;
}

// Init when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCommentSections);
} else {
    initCommentSections();
}

})();
