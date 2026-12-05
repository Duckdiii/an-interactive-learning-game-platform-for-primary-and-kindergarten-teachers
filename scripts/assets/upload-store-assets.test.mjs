import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkStoreTarget, contentTypeOf, unsafeSvgReason } from './upload-store-assets.mjs'

test('the public store url must be the same project and bucket the script uploads to', () => {
  const env = { SUPABASE_URL: 'https://ref.supabase.co', ASSET_STORAGE_BUCKET: 'game-assets' }
  checkStoreTarget(env)
  checkStoreTarget({ ...env, ASSET_STORAGE_PUBLIC_URL: 'https://ref.supabase.co/storage/v1/object/public/game-assets/' })
  for (const url of ['https://ref.supabase.co/storage/v1/object/public/game-narration', 'https://other.supabase.co/storage/v1/object/public/game-assets',
    'https://other.example/x/object/public/game-assets']) {
    assert.throws(() => checkStoreTarget({ ...env, ASSET_STORAGE_PUBLIC_URL: url }), /phải là/, url)
  }
})

test('content type follows the extension and unknown types are refused', () => {
  assert.equal(contentTypeOf('a/b/cat.SVG'), 'image/svg+xml')
  assert.equal(contentTypeOf('a/b/cat.png'), 'image/png')
  assert.throws(() => contentTypeOf('a/b/cat.html'), /Không hỗ trợ/)
})

test('svg with runnable content or outside links is refused, plain shapes and #id references pass', () => {
  assert.equal(unsafeSvgReason('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">'
    + '<defs><linearGradient id="g"/></defs><rect fill="url(#g)" style="fill: url( \'#g\' )"/><use xlink:href="#g"/></svg>'), null)
  for (const svg of ['<svg><script>alert(1)</script></svg>', '<svg onload="x()"></svg>', '<svg><a href="javascript:x()"/></svg>',
    '<svg><foreignObject/></svg>', '<svg><image href="https://evil.example/x.png"/></svg>', '<svg><use xlink:href="other.svg#a"/></svg>',
    // Các cách lách bộ lọc cũ mà review đã chạy thử ra.
    '<svg><h:script xmlns:h="http://www.w3.org/1999/xhtml">alert(1)</h:script></svg>',
    '<!DOCTYPE svg [<!ENTITY s "&#60;script&#62;alert(1)&#60;/script&#62;">]><svg>&s;</svg>',
    '<svg><a href="#x"><set attributeName="href" to="jav&#x61;script:alert(1)"/></a></svg>',
    '<svg><h:iframe xmlns:h="http://www.w3.org/1999/xhtml" src="data:text/html;base64,AAAA"/></svg>',
    '<svg><rect style="fill:url(https://evil.test/x)"/></svg>', '<svg><rect style="fill:url( \' https://evil.test/x\')"/></svg>',
    '<svg><image href=" https://evil.example/x.png"/></svg>', '<svg><animate attributeName="href" values="#a"/></svg>',
    // Vòng review 2: tải tài nguyên ngoài không cần url( hay tiền tố namespace.
    '<svg><style>@import "https://evil.test/x.css";</style></svg>', '<svg><rect style="fill:u\\72l(https://evil.test/x)"/></svg>',
    '<svg><rect style="fill:image-set(\'https://evil.test/x.png\' 1x)"/></svg>',
    '<svg><img xmlns="http://www.w3.org/1999/xhtml" src="https://evil.test/t.png"/></svg>',
    '<svg><video xmlns="http://www.w3.org/1999/xhtml"/></svg>',
    '<svg><meta http-equiv="refresh" content="0;url=https://evil.test/"/></svg>']) {
    assert.notEqual(unsafeSvgReason(svg), null, svg)
  }
})
