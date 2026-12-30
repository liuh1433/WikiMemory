package domain

import "errors"

// ErrNotFound 表示请求的领域对象不存在。
var ErrNotFound = errors.New("资源不存在")
