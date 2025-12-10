const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  mode: 'development', // 开发阶段用 development，打正式包再改 production
  entry: path.resolve(__dirname, 'src', 'index.js'),
  output: {
    filename: 'renderer.js',
    path: path.resolve(__dirname, 'dist'),
    clean: true
  },
  target: 'web', // 这里是给 Electron 的渲染进程用的，目标是浏览器环境
  module: {
    rules: [
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      },
      {
        test: /\.(png|jpg|jpeg|gif|svg)$/,
        type: 'asset/resource'
      }
    ]
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: path.resolve(__dirname, 'public', 'index.html'),
      filename: 'index.html'
    })
  ],
  devtool: 'source-map',
  devServer: {
    static: [
      { directory: path.join(__dirname, 'dist') },
      { directory: path.join(__dirname, 'public') },  // 添加 public 目录
    ],
    port: 8080,
    hot: false,          // 禁用热更新（Phaser 不支持 HMR）
    liveReload: true,    // 启用实时刷新（完全刷新页面）
    open: false,         // 不自动打开浏览器（因为用 Electron）
    watchFiles: ['src/**/*'], // 监听 src 目录下的所有文件
  }
};
