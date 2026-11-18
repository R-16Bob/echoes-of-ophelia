// 全局音频单例：数据层只提供事件表，业务代码只调用 audio.playEvent / audio.sfx。
import { AudioController } from './controller.js';

export const audio = new AudioController();
